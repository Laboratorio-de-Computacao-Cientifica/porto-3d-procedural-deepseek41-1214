import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { ContainerFactory, CONTAINER_PALETTE } from "../container/ContainerFactory.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";

export type CraneState =
  | "IDLE"
  | "POSITION_TROLLEY"
  | "LOWER_SPREADER"
  | "LOCK"
  | "HOIST"
  | "TRAVEL"
  | "LOWER_LOAD"
  | "UNLOCK"
  | "RETRACT"
  | "RETURN";

export const CRANE_STATE_LABELS: Record<CraneState, string> = {
  IDLE: "Aguardando",
  POSITION_TROLLEY: "Posicionando trolley",
  LOWER_SPREADER: "Descendo spreader",
  LOCK: "Acoplando contêiner",
  HOIST: "Elevando carga",
  TRAVEL: "Transportando",
  LOWER_LOAD: "Depositando carga",
  UNLOCK: "Desacoplando",
  RETRACT: "Recolhendo mecanismo",
  RETURN: "Retornando",
};

export interface CraneConfig {
  height: number;
  boomLength: number;
  gauge: number;
  span: number;
  seed: number;
}

export const DEFAULT_CRANE_CONFIG: CraneConfig = {
  height: 58,
  boomLength: 60,
  gauge: 18,
  span: 16,
  seed: 2026,
};

/** Posições locais (relativas ao centro do guindaste). */
const PICKUP_Z = 26;
const DROP_Z = -6;
const TROLLEY_MIN_Z = -10;
const BOOM_Y = 44;
const SAFE_HEIGHT = 30;
const PICKUP_Y = 16.4;
const DROP_Y = 3.6;

function easeInOut(k: number): number {
  const t = Math.max(0, Math.min(1, k));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Guindaste portuário ship-to-shore (STS) procedural com máquina de estados
 * de ciclo de movimentação de contêiner.
 */
export class Crane {
  readonly group = new THREE.Group();
  readonly config: CraneConfig;

  private trolley = new THREE.Group();
  private spreader = new THREE.Group();
  private cables: THREE.Mesh[] = [];
  private cableAnchors: THREE.Vector3[] = [];
  private loadContainer: THREE.Group | null = null;
  private warningLights: THREE.Mesh[] = [];
  private wheels: THREE.Object3D[] = [];

  // estado do ciclo
  private state: CraneState = "IDLE";
  private stateTime = 0;
  private stateDuration = 1;
  private cycleCount = 0;
  private enabled = true;
  private paused = false;

  // posições animadas
  private trolleyZ = TROLLEY_MIN_Z;
  private spreaderY = SAFE_HEIGHT;
  private fromTrolleyZ = TROLLEY_MIN_Z;
  private toTrolleyZ = TROLLEY_MIN_Z;
  private fromSpreaderY = SAFE_HEIGHT;
  private toSpreaderY = SAFE_HEIGHT;
  private hasLoad = false;
  private time = 0;
  private containerCounter = 0;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
    private containerFactory: ContainerFactory,
    config: Partial<CraneConfig> = {},
  ) {
    this.config = { ...DEFAULT_CRANE_CONFIG, ...config };
    this.group.name = "crane";
    this.group.position.set(WORLD.craneX, 0, WORLD.craneRailZ);

    this.buildPortal();
    this.buildUpperStructure();
    this.buildBoom();
    this.buildMachinery();
    this.buildTrolley();
    this.buildSpreader();
    this.buildRails();

    // partes móveis não são fundidas
    this.trolley.userData.noMerge = true;
    this.spreader.userData.noMerge = true;
    for (const c of this.cables) c.userData.noMerge = true;
    mergeStaticGroup(this.group);
  }

  // ------------------------------------------------------------ estrutura

  private buildPortal(): void {
    const { gauge, span } = this.config;
    const steel = this.mat.paintedSteel(0xd8dde2, 0.42, 0.6);
    const dark = this.mat.darkSteel();
    const halfSpan = span / 2;
    const halfGauge = gauge / 2;
    const legH = 30;

    // 4 pernas
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(this.geo.box(1.3, legH, 1.3), steel);
        leg.position.set(sx * halfSpan, legH / 2, sz * halfGauge);
        leg.castShadow = true;
        leg.receiveShadow = true;
        this.group.add(leg);

        // sapata + bogie
        const bogie = new THREE.Mesh(this.geo.box(2.2, 1.0, 3.4), dark);
        bogie.position.set(sx * halfSpan, 0.9, sz * halfGauge);
        this.group.add(bogie);

        // rodas
        for (const dx of [-0.6, 0.6]) {
          const wheel = this.geo.wheel(0.55, 0.4, this.mat.rubber(), dark);
          wheel.position.set(sx * halfSpan + dx, 0.55, sz * halfGauge);
          this.group.add(wheel);
          this.wheels.push(wheel);
        }
      }
    }

    // vigas longitudinais (ao longo de z) no topo das pernas
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(this.geo.box(1.0, 1.2, gauge + 2), steel);
      beam.position.set(sx * halfSpan, legH, 0);
      beam.castShadow = true;
      this.group.add(beam);
    }
    // vigas transversais (ao longo de x)
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(this.geo.box(span + 2, 1.2, 1.0), steel);
      beam.position.set(0, legH, sz * halfGauge);
      beam.castShadow = true;
      this.group.add(beam);
    }

    // contraventamento diagonal nas faces laterais (x = ±halfSpan)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const a = new THREE.Vector3(sx * halfSpan, 2, sz * halfGauge);
        const b = new THREE.Vector3(sx * halfSpan, legH - 1, -sz * halfGauge);
        this.group.add(this.geo.beamBetween(a, b, 0.35, steel));
      }
    }
    // contraventamento nas faces frontais (z = ±halfGauge)
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const a = new THREE.Vector3(sx * halfSpan, 2, sz * halfGauge);
        const b = new THREE.Vector3(-sx * halfSpan, legH - 1, sz * halfGauge);
        this.group.add(this.geo.beamBetween(a, b, 0.35, steel));
      }
    }

    // faixas zebradas nas pernas
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const band = new THREE.Mesh(this.geo.box(1.36, 1.6, 1.36), this.mat.hazard());
        band.position.set(sx * halfSpan, 2.4, sz * halfGauge);
        this.group.add(band);
      }
    }

    // escadas de acesso
    for (const sx of [-1, 1]) {
      const ladder = this.geo.ladder(legH, 0.8, dark);
      ladder.position.set(sx * (halfSpan + 0.9), 0, halfGauge);
      this.group.add(ladder);
    }
  }

  private buildUpperStructure(): void {
    const { span, gauge } = this.config;
    const steel = this.mat.paintedSteel(0xd8dde2, 0.42, 0.6);
    const halfSpan = span / 2;
    const halfGauge = gauge / 2;

    // plataforma superior (entre y=30 e y=44)
    const platform = new THREE.Mesh(this.geo.box(span + 1, 0.4, gauge + 1), steel);
    platform.position.set(0, 30.2, 0);
    platform.castShadow = true;
    this.group.add(platform);

    // colunas da estrutura superior
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(this.geo.box(0.9, 14, 0.9), steel);
        col.position.set(sx * halfSpan, 37, sz * halfGauge);
        col.castShadow = true;
        this.group.add(col);
      }
    }

    // vigas de topo
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(this.geo.box(0.9, 1.0, gauge + 1), steel);
      beam.position.set(sx * halfSpan, BOOM_Y, 0);
      this.group.add(beam);
    }
    for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(this.geo.box(span + 1, 1.0, 0.9), steel);
      beam.position.set(0, BOOM_Y, sz * halfGauge);
      this.group.add(beam);
    }

    // treliça diagonal da estrutura superior
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const a = new THREE.Vector3(sx * halfSpan, 30.4, sz * halfGauge);
        const b = new THREE.Vector3(sx * halfSpan, BOOM_Y - 0.5, -sz * halfGauge);
        this.group.add(this.geo.beamBetween(a, b, 0.3, steel));
      }
    }

    // A-frame (pórtico inclinado) que sustenta os cabos da lança
    const apexY = this.config.height;
    const apexZ = -4;
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * halfSpan * 0.8, BOOM_Y, -halfGauge);
      const b = new THREE.Vector3(sx * 2.2, apexY, apexZ);
      this.group.add(this.geo.beamBetween(a, b, 0.55, steel));
      const c = new THREE.Vector3(sx * halfSpan * 0.8, BOOM_Y, halfGauge);
      this.group.add(this.geo.beamBetween(c, b, 0.55, steel));
    }
    // travessa do apex
    const apexBeam = new THREE.Mesh(this.geo.box(5.2, 0.7, 0.7), steel);
    apexBeam.position.set(0, apexY, apexZ);
    this.group.add(apexBeam);

    // luz de advertência no topo
    const beacon = new THREE.Mesh(this.geo.sphere(0.45, 8), this.mat.emissive(0xff3a2a, 2.6));
    beacon.position.set(0, apexY + 0.9, apexZ);
    this.group.add(beacon);
    this.warningLights.push(beacon);
  }

  private buildBoom(): void {
    const { boomLength } = this.config;
    const steel = this.mat.paintedSteel(0xd8dde2, 0.42, 0.6);
    const dark = this.mat.darkSteel();
    const boomStart = -14;
    const boomEnd = boomStart + boomLength;
    const boomCenter = (boomStart + boomEnd) / 2;

    // cordas superiores e inferiores da lança (treliça espacial)
    const halfW = 1.6;
    for (const sx of [-1, 1]) {
      for (const dy of [0, 3.2]) {
        const chord = new THREE.Mesh(this.geo.box(0.45, 0.45, boomLength), steel);
        chord.position.set(sx * halfW, BOOM_Y + dy, boomCenter);
        chord.castShadow = true;
        this.group.add(chord);
      }
    }

    // treliça: montantes e diagonais ao longo da lança
    const bays = 20;
    const step = boomLength / bays;
    for (let i = 0; i <= bays; i++) {
      const z = boomStart + i * step;
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(this.geo.box(0.28, 3.2, 0.28), steel);
        post.position.set(sx * halfW, BOOM_Y + 1.6, z);
        this.group.add(post);
      }
      // travessa transversal
      const cross = new THREE.Mesh(this.geo.box(halfW * 2, 0.28, 0.28), steel);
      cross.position.set(0, BOOM_Y + 3.2, z);
      this.group.add(cross);
      if (i < bays) {
        const z2 = z + step;
        const up = i % 2 === 0;
        for (const sx of [-1, 1]) {
          const a = new THREE.Vector3(sx * halfW, BOOM_Y + (up ? 0 : 3.2), z);
          const b = new THREE.Vector3(sx * halfW, BOOM_Y + (up ? 3.2 : 0), z2);
          this.group.add(this.geo.beamBetween(a, b, 0.22, steel));
        }
      }
    }

    // passarela e guarda-corpo sobre a lança
    const walkway = new THREE.Mesh(this.geo.box(1.2, 0.12, boomLength), dark);
    walkway.position.set(halfW + 0.9, BOOM_Y + 0.1, boomCenter);
    this.group.add(walkway);
    const rail = this.geo.railing(boomLength, 1.0, dark);
    rail.rotation.y = Math.PI / 2;
    rail.position.set(halfW + 1.5, BOOM_Y + 0.16, boomCenter);
    this.group.add(rail);

    // cabos de sustentação (backstays) do apex até a lança
    const apex = new THREE.Vector3(0, this.config.height, -4);
    const ropeMat = this.mat.paintedSteel(0x2a2a2a, 0.9, 0.1);
    for (const sx of [-1, 1]) {
      const tip = new THREE.Vector3(sx * halfW, BOOM_Y + 3.2, boomEnd - 2);
      this.group.add(this.geo.tubeBetween(apex, tip, 0.09, ropeMat, 5));
      const mid = new THREE.Vector3(sx * halfW, BOOM_Y + 3.2, boomCenter);
      this.group.add(this.geo.tubeBetween(apex, mid, 0.09, ropeMat, 5));
    }

    // cabine do operador suspensa sob a lança
    const cab = new THREE.Group();
    const cabBody = new THREE.Mesh(this.geo.box(2.6, 2.8, 3.0), this.mat.paintedSteel(0xe8e8e2, 0.5, 0.3));
    cabBody.castShadow = true;
    cab.add(cabBody);
    const cabGlass = new THREE.Mesh(this.geo.box(2.7, 1.5, 3.1), this.mat.glass(0.75));
    cabGlass.position.y = 0.4;
    cab.add(cabGlass);
    cab.position.set(-halfW - 1.6, BOOM_Y - 2.4, 6);
    this.group.add(cab);
    // suporte da cabine
    this.group.add(
      this.geo.beamBetween(
        new THREE.Vector3(-halfW - 1.6, BOOM_Y - 1.0, 6),
        new THREE.Vector3(-halfW, BOOM_Y, 6),
        0.25,
        steel,
      ),
    );
  }

  private buildMachinery(): void {
    const steel = this.mat.paintedSteel(0xc8ced4, 0.5, 0.5);
    const dark = this.mat.darkSteel();

    // casa de máquinas
    const house = new THREE.Mesh(this.geo.box(7, 4.5, 9), steel);
    house.position.set(0, BOOM_Y + 2.2, -11);
    house.castShadow = true;
    this.group.add(house);

    // contrapeso
    const counter = new THREE.Mesh(this.geo.box(6, 3.2, 3.2), dark);
    counter.position.set(0, BOOM_Y + 1.6, -16.5);
    counter.castShadow = true;
    this.group.add(counter);

    // motores / conjuntos mecânicos
    for (const sx of [-1, 1]) {
      const motor = new THREE.Mesh(this.geo.cylinder(0.9, 0.9, 2.4, 10), dark);
      motor.rotation.z = Math.PI / 2;
      motor.position.set(sx * 2.2, BOOM_Y + 4.8, -11);
      this.group.add(motor);
    }

    // luzes de advertência na casa de máquinas
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(this.geo.sphere(0.3, 6), this.mat.emissive(0xffb020, 2.0));
      lamp.position.set(sx * 3.2, BOOM_Y + 4.6, -8);
      this.group.add(lamp);
      this.warningLights.push(lamp);
    }
  }

  private buildTrolley(): void {
    const steel = this.mat.paintedSteel(0xd8dde2, 0.42, 0.6);
    const dark = this.mat.darkSteel();

    const frame = new THREE.Mesh(this.geo.box(3.6, 0.8, 3.2), steel);
    frame.castShadow = true;
    this.trolley.add(frame);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(this.geo.cylinder(0.35, 0.35, 0.3, 10), dark);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * 1.5, 0.55, sz * 1.2);
        this.trolley.add(wheel);
      }
    }

    // tambores de cabo
    for (const sx of [-1, 1]) {
      const drum = new THREE.Mesh(this.geo.cylinder(0.45, 0.45, 1.2, 10), dark);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(sx * 1.1, 0.7, 0);
      this.trolley.add(drum);
    }

    this.trolley.position.set(0, BOOM_Y + 0.4, TROLLEY_MIN_Z);
    this.group.add(this.trolley);

    // âncoras dos cabos (4 pontos no trolley)
    this.cableAnchors = [
      new THREE.Vector3(-1.2, -0.4, -1.0),
      new THREE.Vector3(1.2, -0.4, -1.0),
      new THREE.Vector3(-1.2, -0.4, 1.0),
      new THREE.Vector3(1.2, -0.4, 1.0),
    ];
  }

  private buildSpreader(): void {
    const steel = this.mat.paintedSteel(0xe0b020, 0.5, 0.4);
    const dark = this.mat.darkSteel();

    const frame = new THREE.Mesh(this.geo.box(2.6, 0.5, 12.4), steel);
    frame.castShadow = true;
    this.spreader.add(frame);

    // twistlocks nas pontas
    for (const sz of [-1, 1]) {
      const lock = new THREE.Mesh(this.geo.box(0.5, 0.35, 0.5), dark);
      lock.position.set(0, -0.4, sz * 5.8);
      this.spreader.add(lock);
    }

    // cabeçote
    const head = new THREE.Mesh(this.geo.box(1.6, 0.9, 1.6), dark);
    head.position.y = 0.7;
    this.spreader.add(head);

    this.spreader.position.set(0, SAFE_HEIGHT, TROLLEY_MIN_Z);
    this.group.add(this.spreader);

    // cabos (4) — atualizados a cada frame
    const ropeMat = this.mat.paintedSteel(0x1e1e1e, 0.9, 0.1);
    for (let i = 0; i < 4; i++) {
      const cable = new THREE.Mesh(this.geo.cylinder(0.06, 0.06, 1, 5), ropeMat);
      this.cables.push(cable);
      this.group.add(cable);
    }
  }

  private buildRails(): void {
    const { gauge } = this.config;
    const railMat = this.mat.galvanized();
    // trilhos correm ao longo do cais (eixo x), não perpendicular a ele
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(this.geo.box(220, 0.18, 2.0), railMat);
      rail.position.set(0, 0.09, sz * (gauge / 2));
      rail.receiveShadow = true;
      this.group.add(rail);
    }
  }

  // ------------------------------------------------------------ ciclo

  private setState(state: CraneState, duration: number): void {
    this.state = state;
    this.stateTime = 0;
    this.stateDuration = duration;
  }

  private beginMove(toTrolleyZ: number, toSpreaderY: number, duration: number, next: CraneState): void {
    this.fromTrolleyZ = this.trolleyZ;
    this.toTrolleyZ = toTrolleyZ;
    this.fromSpreaderY = this.spreaderY;
    this.toSpreaderY = toSpreaderY;
    this.stateDuration = duration;
    this.stateTime = 0;
    this.state = next;
  }

  private attachLoad(): void {
    if (this.loadContainer) return;
    const color = CONTAINER_PALETTE[this.containerCounter % CONTAINER_PALETTE.length]!;
    const container = this.containerFactory.create({
      type: "40ft",
      color,
      withDoors: true,
      withCorners: true,
    });
    container.position.set(0, -1.55, 0);
    this.spreader.add(container);
    this.loadContainer = container;
    this.hasLoad = true;
    this.containerCounter++;
  }

  private detachLoad(): void {
    if (!this.loadContainer) return;
    this.spreader.remove(this.loadContainer);
    this.loadContainer = null;
    this.hasLoad = false;
  }

  /** Inicia um novo ciclo de movimentação. */
  startCycle(): void {
    if (this.state !== "IDLE") return;
    this.enabled = true;
    this.paused = false;
    this.beginMove(PICKUP_Z, SAFE_HEIGHT, 3.0, "POSITION_TROLLEY");
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  reset(): void {
    this.detachLoad();
    this.state = "IDLE";
    this.stateTime = 0;
    this.trolleyZ = TROLLEY_MIN_Z;
    this.spreaderY = SAFE_HEIGHT;
    this.cycleCount = 0;
    this.containerCounter = 0;
    this.paused = false;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.paused = true;
  }

  getState(): CraneState {
    return this.state;
  }

  getStateLabel(): string {
    return CRANE_STATE_LABELS[this.state];
  }

  getCycleCount(): number {
    return this.cycleCount;
  }

  isPaused(): boolean {
    return this.paused;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getLoadId(): string | null {
    return this.hasLoad ? `CRANE-${String(this.containerCounter).padStart(4, "0")}` : null;
  }

  /** Posição mundial do contêiner em movimentação (para câmera de acompanhamento). */
  getLoadWorldPosition(): THREE.Vector3 | null {
    if (!this.loadContainer) return null;
    return this.loadContainer.getWorldPosition(new THREE.Vector3());
  }

  update(delta: number): void {
    this.time += delta;

    // luzes de advertência piscando
    const blink = Math.sin(this.time * 3.2) > 0 ? 2.6 : 0.4;
    for (const l of this.warningLights) {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = blink;
    }

    if (this.paused || !this.enabled) {
      this.updateCables();
      return;
    }

    this.stateTime += delta;
    const k = Math.min(1, this.stateTime / this.stateDuration);
    const e = easeInOut(k);

    switch (this.state) {
      case "IDLE":
        // aguarda comando
        break;

      case "POSITION_TROLLEY":
        this.trolleyZ = this.fromTrolleyZ + (this.toTrolleyZ - this.fromTrolleyZ) * e;
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.beginMove(PICKUP_Z, PICKUP_Y, 3.2, "LOWER_SPREADER");
        break;

      case "LOWER_SPREADER":
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.setState("LOCK", 1.2);
        break;

      case "LOCK":
        if (k >= 0.5 && !this.hasLoad) this.attachLoad();
        if (k >= 1) this.beginMove(PICKUP_Z, SAFE_HEIGHT, 3.4, "HOIST");
        break;

      case "HOIST":
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.beginMove(DROP_Z, SAFE_HEIGHT, 5.0, "TRAVEL");
        break;

      case "TRAVEL":
        this.trolleyZ = this.fromTrolleyZ + (this.toTrolleyZ - this.fromTrolleyZ) * e;
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.beginMove(DROP_Z, DROP_Y, 3.2, "LOWER_LOAD");
        break;

      case "LOWER_LOAD":
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.setState("UNLOCK", 1.2);
        break;

      case "UNLOCK":
        if (k >= 0.5 && this.hasLoad) this.detachLoad();
        if (k >= 1) this.beginMove(DROP_Z, SAFE_HEIGHT, 2.6, "RETRACT");
        break;

      case "RETRACT":
        this.spreaderY = this.fromSpreaderY + (this.toSpreaderY - this.fromSpreaderY) * e;
        if (k >= 1) this.beginMove(TROLLEY_MIN_Z, SAFE_HEIGHT, 3.0, "RETURN");
        break;

      case "RETURN":
        this.trolleyZ = this.fromTrolleyZ + (this.toTrolleyZ - this.fromTrolleyZ) * e;
        if (k >= 1) {
          this.cycleCount++;
          this.setState("IDLE", 1.5);
        }
        break;
    }

    // após IDLE, reinicia automaticamente se habilitado
    if (this.state === "IDLE" && this.stateTime > 1.5 && this.enabled) {
      this.startCycle();
    }

    this.trolley.position.z = this.trolleyZ;
    this.spreader.position.set(0, this.spreaderY, this.trolleyZ);
    this.updateCables();
  }

  private updateCables(): void {
    const trolleyY = BOOM_Y + 0.4;
    const spreaderTop = this.spreaderY + 1.1;
    for (let i = 0; i < 4; i++) {
      const anchor = this.cableAnchors[i]!;
      const from = new THREE.Vector3(anchor.x, trolleyY + anchor.y, this.trolleyZ + anchor.z);
      const to = new THREE.Vector3(anchor.x * 0.8, spreaderTop, this.trolleyZ + anchor.z * 0.8);
      const cable = this.cables[i]!;
      const dir = new THREE.Vector3().subVectors(to, from);
      const len = dir.length();
      cable.position.copy(from).addScaledVector(dir, 0.5);
      cable.scale.set(1, len, 1);
      cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
  }

  /** Centro do guindaste no mundo (para foco de câmera). */
  getCenter(): THREE.Vector3 {
    return new THREE.Vector3(WORLD.craneX, 30, WORLD.craneRailZ);
  }

  dispose(): void {
    this.loadContainer?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
  }
}
