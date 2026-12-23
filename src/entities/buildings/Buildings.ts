import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { SeededRandom } from "../../procedural/SeededRandom.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";

/**
 * Edificações industriais: armazém, prédio administrativo, portaria com
 * cancela animada, torres de iluminação e elementos cenográficos.
 */
export class Buildings {
  readonly group = new THREE.Group();
  /** Torres de iluminação ficam em grupo próprio (camada "lighting"). */
  readonly lightTowers = new THREE.Group();
  readonly gateBarrier = new THREE.Group();
  private gateOpen = 0;
  private gateTarget = 0;
  private towerLights: THREE.Mesh[] = [];
  private towerPointLights: THREE.PointLight[] = [];
  private towerLightOn = true;
  private rng: SeededRandom;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
    seed: number,
  ) {
    this.group.name = "buildings";
    this.lightTowers.name = "light-towers";
    this.rng = new SeededRandom(seed ^ 0x7a3c1d9);
    this.buildWarehouse();
    this.buildAdminBuilding();
    this.buildGatehouse();
    this.buildLightTowers();
    this.buildDecor();

    this.gateBarrier.userData.noMerge = true;
    mergeStaticGroup(this.group);
    mergeStaticGroup(this.lightTowers);
  }

  // ------------------------------------------------------------ armazém

  private buildWarehouse(): void {
    const w = 45;
    const d = 25;
    const h = 12;
    const x = -78;
    const z = -52;

    const wallMat = this.mat.corrugated("#8d949c", 8, 4);
    const roofMat = this.mat.corrugated("#6f767e", 8, 4);
    const dark = this.mat.darkSteel();

    const body = new THREE.Mesh(this.geo.box(w, h, d), wallMat);
    body.position.set(x, h / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // telhado inclinado (duas águas)
    const roofH = 3.2;
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(this.geo.box(w + 1.5, 0.3, d / 2 + 1.2), roofMat);
      slope.position.set(x, h + roofH / 2, z + side * (d / 4));
      slope.rotation.x = side * Math.atan2(roofH, d / 2);
      slope.castShadow = true;
      this.group.add(slope);
    }
    // cumeeira
    const ridge = new THREE.Mesh(this.geo.box(w + 1.5, 0.4, 0.6), dark);
    ridge.position.set(x, h + roofH, z);
    this.group.add(ridge);

    // portões industriais
    const gateMat = this.mat.paintedSteel(0x4a5560, 0.6, 0.5);
    for (const dx of [-12, 0, 12]) {
      const gate = new THREE.Mesh(this.geo.box(8, 7, 0.3), gateMat);
      gate.position.set(x + dx, 3.5, z + d / 2 + 0.2);
      this.group.add(gate);
      // faixa zebrada no portão
      const stripe = new THREE.Mesh(this.geo.box(8, 0.5, 0.34), this.mat.hazard());
      stripe.position.set(x + dx, 6.6, z + d / 2 + 0.22);
      this.group.add(stripe);
    }

    // janelas laterais
    const winMat = this.mat.buildingWindows(6, 2);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(this.geo.plane(w * 0.8, 3), winMat);
      win.position.set(x, h * 0.72, z + side * (d / 2 + 0.06));
      win.rotation.y = side > 0 ? 0 : Math.PI;
      this.group.add(win);
    }

    // ventiladores de cobertura
    for (const dx of [-14, 0, 14]) {
      const vent = new THREE.Mesh(this.geo.cylinder(0.9, 0.9, 1.2, 10), dark);
      vent.position.set(x + dx, h + roofH + 0.4, z);
      this.group.add(vent);
    }

    // calhas e tubulações externas
    const pipeMat = this.mat.paintedSteel(0x8a8f96, 0.5, 0.7);
    for (const dx of [-w / 2 + 1, w / 2 - 1]) {
      const pipe = new THREE.Mesh(this.geo.cylinder(0.16, 0.16, h, 8), pipeMat);
      pipe.position.set(x + dx, h / 2, z + d / 2 + 0.4);
      this.group.add(pipe);
    }

    // docas de carregamento
    for (const dx of [-12, 0, 12]) {
      const dock = new THREE.Mesh(this.geo.box(9, 1.2, 3), this.mat.concrete(2, 1));
      dock.position.set(x + dx, 0.6, z + d / 2 + 1.6);
      dock.receiveShadow = true;
      this.group.add(dock);
    }

    // placa de identificação
    const sign = new THREE.Mesh(this.geo.plane(14, 3), this.mat.sign("ARMAZÉM 01", "#12324a", "#e8f4ff"));
    sign.position.set(x, h + 1.2, z + d / 2 + 0.2);
    this.group.add(sign);

    // iluminação externa
    for (const dx of [-16, 0, 16]) {
      const lamp = new THREE.Mesh(this.geo.sphere(0.3, 6), this.mat.emissive(0xffe0a0, 1.8));
      lamp.position.set(x + dx, h - 1.5, z + d / 2 + 0.6);
      this.group.add(lamp);
    }
  }

  // ------------------------------------------------------------ administração

  private buildAdminBuilding(): void {
    const w = 26;
    const d = 16;
    const floors = 3;
    const floorH = 3.6;
    const h = floors * floorH;
    const x = 78;
    const z = -58;

    const wallMat = this.mat.paintedSteel(0xd8d4c8, 0.75, 0.1);
    const dark = this.mat.darkSteel();

    const body = new THREE.Mesh(this.geo.box(w, h, d), wallMat);
    body.position.set(x, h / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // faixas de janelas por pavimento
    const winMat = this.mat.buildingWindows(8, 1);
    for (let f = 0; f < floors; f++) {
      const y = floorH * (f + 0.55);
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(this.geo.plane(w * 0.86, floorH * 0.55), winMat);
        win.position.set(x, y, z + side * (d / 2 + 0.06));
        win.rotation.y = side > 0 ? 0 : Math.PI;
        this.group.add(win);
      }
      const winFront = new THREE.Mesh(this.geo.plane(d * 0.8, floorH * 0.55), winMat);
      winFront.position.set(x + w / 2 + 0.06, y, z);
      winFront.rotation.y = Math.PI / 2;
      this.group.add(winFront);
    }

    // entrada principal
    const entrance = new THREE.Mesh(this.geo.box(6, 3.2, 0.4), this.mat.glass(0.7));
    entrance.position.set(x, 1.6, z + d / 2 + 0.2);
    this.group.add(entrance);
    const canopy = new THREE.Mesh(this.geo.box(8, 0.3, 3), dark);
    canopy.position.set(x, 3.6, z + d / 2 + 1.4);
    this.group.add(canopy);

    // escadas
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(this.geo.box(6, 0.2, 0.5), this.mat.concrete(1, 1));
      step.position.set(x, 0.1 + i * 0.2, z + d / 2 + 2.6 - i * 0.5);
      this.group.add(step);
    }

    // estacionamento
    const parkMat = this.mat.asphalt(4, 2);
    const park = new THREE.Mesh(this.geo.box(30, 0.1, 14), parkMat);
    park.position.set(x, 0.35, z + d / 2 + 10);
    park.receiveShadow = true;
    this.group.add(park);
    const lineMat = this.mat.paintedSteel(0xe8e8e0, 0.9, 0.1);
    for (let i = 0; i < 8; i++) {
      const line = new THREE.Mesh(this.geo.box(0.12, 0.02, 5), lineMat);
      line.position.set(x - 12 + i * 3.4, 0.41, z + d / 2 + 10);
      this.group.add(line);
    }

    // iluminação interna aparente
    for (let f = 0; f < floors; f++) {
      const lamp = new THREE.Mesh(this.geo.sphere(0.25, 6), this.mat.emissive(0xffe0a0, 1.4));
      lamp.position.set(x, floorH * (f + 0.9), z + d / 2 + 0.4);
      this.group.add(lamp);
    }
  }

  // ------------------------------------------------------------ portaria

  private buildGatehouse(): void {
    const x = 0;
    const z = -84;

    const wallMat = this.mat.paintedSteel(0xe0ddd2, 0.7, 0.1);
    const dark = this.mat.darkSteel();

    // guarita
    const booth = new THREE.Mesh(this.geo.box(4, 3, 4), wallMat);
    booth.position.set(x - 8, 1.5, z);
    booth.castShadow = true;
    this.group.add(booth);
    const boothGlass = new THREE.Mesh(this.geo.box(4.1, 1.4, 4.1), this.mat.glass(0.7));
    boothGlass.position.set(x - 8, 2.0, z);
    this.group.add(boothGlass);
    const boothRoof = new THREE.Mesh(this.geo.box(5, 0.3, 5), dark);
    boothRoof.position.set(x - 8, 3.15, z);
    this.group.add(boothRoof);

    // vias de entrada e saída
    const roadMat = this.mat.asphalt(6, 2);
    for (const dx of [-4, 4]) {
      const road = new THREE.Mesh(this.geo.box(6, 0.1, 16), roadMat);
      road.position.set(x + dx, 0.35, z + 4);
      road.receiveShadow = true;
      this.group.add(road);
    }

    // cancela animada
    const post = new THREE.Mesh(this.geo.box(0.4, 1.4, 0.4), dark);
    post.position.set(x - 1, 0.7, z + 2);
    this.group.add(post);

    const arm = new THREE.Mesh(this.geo.box(7, 0.22, 0.22), this.mat.hazard());
    arm.position.set(3, 0, 0);
    this.gateBarrier.add(arm);
    this.gateBarrier.position.set(x - 1, 1.3, z + 2);
    this.group.add(this.gateBarrier);

    // semáforo
    const pole = new THREE.Mesh(this.geo.cylinder(0.12, 0.12, 4, 8), dark);
    pole.position.set(x + 8, 2, z + 2);
    this.group.add(pole);
    const box = new THREE.Mesh(this.geo.box(0.6, 1.6, 0.4), dark);
    box.position.set(x + 8, 4.2, z + 2);
    this.group.add(box);
    const red = new THREE.Mesh(this.geo.sphere(0.18, 8), this.mat.emissive(0xe03a2f, 2.2));
    red.position.set(x + 8, 4.6, z + 2.22);
    this.group.add(red);
    const green = new THREE.Mesh(this.geo.sphere(0.18, 8), this.mat.emissive(0x2fbf5f, 0.4));
    green.position.set(x + 8, 3.8, z + 2.22);
    this.group.add(green);

    // placa de identificação
    const sign = new THREE.Mesh(this.geo.plane(10, 2.4), this.mat.sign("PORTO SUL", "#12324a", "#e8f4ff"));
    sign.position.set(x, 5.2, z - 2);
    this.group.add(sign);
    for (const dx of [-4.5, 4.5]) {
      const p = new THREE.Mesh(this.geo.box(0.25, 5.2, 0.25), dark);
      p.position.set(x + dx, 2.6, z - 2);
      this.group.add(p);
    }

    // cerca perimetral
    const fenceMat = this.mat.galvanized();
    for (let fx = -WORLD.landHalfX + 6; fx < WORLD.landHalfX - 6; fx += 6) {
      if (Math.abs(fx) < 12) continue; // abertura da portaria
      const post = new THREE.Mesh(this.geo.box(0.12, 2.4, 0.12), fenceMat);
      post.position.set(fx, 1.2, z - 6);
      this.group.add(post);
    }
    for (const y of [0.6, 1.4, 2.2]) {
      const rail = new THREE.Mesh(this.geo.box(WORLD.landHalfX * 2 - 12, 0.06, 0.06), fenceMat);
      rail.position.set(0, y, z - 6);
      this.group.add(rail);
    }
  }

  // ------------------------------------------------------------ torres

  private buildLightTowers(): void {
    const positions: Array<[number, number]> = [
      [-100, 40],
      [-40, 40],
      [40, 40],
      [100, 40],
      [-90, -20],
      [-25.9, -20],
      [90, -20],
      [-60, -70],
      [60, -70],
    ];
    positions.forEach(([x, z], index) => {
      this.lightTowers.add(this.createLightTower(x, z));
      // luzes reais apenas em algumas torres (limitação de luzes dinâmicas)
      if (index % 2 === 0) {
        const light = new THREE.PointLight(0xffd9a0, 0, 120, 1.6);
        light.position.set(x, 29, z);
        light.castShadow = false;
        this.lightTowers.add(light);
        this.towerPointLights.push(light);
      }
    });
  }

  private createLightTower(x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const h = 30;
    const steel = this.mat.paintedSteel(0x9aa2aa, 0.5, 0.6);
    const dark = this.mat.darkSteel();

    // base de concreto
    const base = new THREE.Mesh(this.geo.box(2.4, 1.0, 2.4), this.mat.concrete(1, 1));
    base.position.y = 0.5;
    g.add(base);

    // torre treliçada (4 colunas + travessas)
    const half = 0.7;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(this.geo.box(0.16, h, 0.16), steel);
        col.position.set(sx * half, h / 2, sz * half);
        col.castShadow = true;
        g.add(col);
      }
    }
    const bays = 10;
    for (let i = 0; i <= bays; i++) {
      const y = (i / bays) * h;
      for (const sz of [-1, 1]) {
        const bar = new THREE.Mesh(this.geo.box(half * 2, 0.1, 0.1), steel);
        bar.position.set(0, y, sz * half);
        g.add(bar);
      }
      for (const sx of [-1, 1]) {
        const bar = new THREE.Mesh(this.geo.box(0.1, 0.1, half * 2), steel);
        bar.position.set(sx * half, y, 0);
        g.add(bar);
      }
      if (i < bays) {
        const y2 = ((i + 1) / bays) * h;
        const up = i % 2 === 0;
        g.add(
          this.geo.beamBetween(
            new THREE.Vector3(-half, up ? y : y2, half),
            new THREE.Vector3(half, up ? y2 : y, half),
            0.08,
            steel,
          ),
        );
      }
    }

    // plataforma superior
    const platform = new THREE.Mesh(this.geo.box(3.2, 0.2, 3.2), dark);
    platform.position.y = h + 0.1;
    g.add(platform);

    // conjunto de refletores
    const lampMat = this.mat.emissive(0xfff0c0, 2.2);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lamp = new THREE.Mesh(this.geo.box(0.9, 0.5, 0.7), lampMat);
        lamp.position.set(sx * 0.9, h + 0.5, sz * 0.9);
        lamp.rotation.x = 0.5;
        g.add(lamp);
        this.towerLights.push(lamp);
      }
    }

    // escada de manutenção
    const ladder = this.geo.ladder(h, 0.5, dark);
    ladder.position.set(half + 0.2, 0, 0);
    g.add(ladder);

    // luz de advertência
    const beacon = new THREE.Mesh(this.geo.sphere(0.22, 6), this.mat.emissive(0xff3a2a, 2.4));
    beacon.position.y = h + 1.2;
    g.add(beacon);

    g.position.set(x, 0, z);
    return g;
  }

  // ------------------------------------------------------------ decor

  private buildDecor(): void {
    const { landHalfX, landHalfZ } = WORLD;

    // postes de iluminação menores
    for (let i = 0; i < 16; i++) {
      const x = this.rng.range(-landHalfX + 10, landHalfX - 10);
      const z = this.rng.range(-landHalfZ + 10, 20);
      const pole = new THREE.Mesh(this.geo.cylinder(0.1, 0.14, 8, 6), this.mat.galvanized());
      pole.position.set(x, 4, z);
      this.group.add(pole);
      const arm = new THREE.Mesh(this.geo.box(1.6, 0.1, 0.1), this.mat.galvanized());
      arm.position.set(x + 0.8, 8, z);
      this.group.add(arm);
      const lamp = new THREE.Mesh(this.geo.box(0.6, 0.16, 0.3), this.mat.emissive(0xffe0a0, 1.6));
      lamp.position.set(x + 1.5, 7.9, z);
      this.group.add(lamp);
    }

    // transformadores estilizados
    for (const [x, z] of [
      [-112, -30],
      [112, -30],
    ] as const) {
      const box = new THREE.Mesh(this.geo.box(2.4, 2.6, 1.8), this.mat.paintedSteel(0x6a7278, 0.6, 0.4));
      box.position.set(x, 1.3, z);
      box.castShadow = true;
      this.group.add(box);
      for (const dx of [-0.7, 0.7]) {
        const bushing = new THREE.Mesh(this.geo.cylinder(0.12, 0.12, 0.8, 6), this.mat.paintedSteel(0x8a5a34, 0.7, 0.3));
        bushing.position.set(x + dx, 3.0, z);
        this.group.add(bushing);
      }
    }

    // paletes e tambores
    for (let i = 0; i < 18; i++) {
      const x = this.rng.range(-landHalfX + 20, landHalfX - 20);
      const z = this.rng.range(-landHalfZ + 20, 10);
      if (this.rng.chance(0.5)) {
        const pallet = new THREE.Mesh(this.geo.box(1.2, 0.16, 1.0), this.mat.wood());
        pallet.position.set(x, 0.48, z);
        this.group.add(pallet);
      } else {
        const drum = new THREE.Mesh(this.geo.cylinder(0.3, 0.3, 0.9, 10), this.mat.paintedSteel(0x2f5d8a, 0.6, 0.4));
        drum.position.set(x, 0.85, z);
        this.group.add(drum);
      }
    }

    // árvores distantes (silhuetas no horizonte)
    const treeMat = this.mat.paintedSteel(0x2f4a34, 0.9, 0.0);
    for (let i = 0; i < 26; i++) {
      const x = this.rng.range(-landHalfX, landHalfX);
      const z = -landHalfZ - this.rng.range(4, 30);
      const trunk = new THREE.Mesh(this.geo.cylinder(0.3, 0.4, 3, 6), this.mat.paintedSteel(0x4a3a2a, 0.9, 0.0));
      trunk.position.set(x, 1.5, z);
      this.group.add(trunk);
      const crown = new THREE.Mesh(this.geo.cone(2.2, 6, 8), treeMat);
      crown.position.set(x, 6, z);
      this.group.add(crown);
    }

    // morros no horizonte
    const hillMat = this.mat.paintedSteel(0x3a4a3a, 0.95, 0.0);
    for (let i = 0; i < 8; i++) {
      const x = -landHalfX + i * 36 + this.rng.range(-8, 8);
      const hill = new THREE.Mesh(this.geo.cone(this.rng.range(28, 46), this.rng.range(14, 26), 10), hillMat);
      hill.position.set(x, 0, -landHalfZ - 90 - this.rng.range(0, 40));
      this.group.add(hill);
    }
  }

  // ------------------------------------------------------------ animação

  /** Abre/fecha a cancela. */
  setGateOpen(open: boolean): void {
    this.gateTarget = open ? 1 : 0;
  }

  setTowerLights(on: boolean): void {
    this.towerLightOn = on;
    for (const l of this.towerLights) {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.6 : 0.05;
    }
    for (const light of this.towerPointLights) {
      light.intensity = on ? 900 : 0;
    }
  }

  areTowerLightsOn(): boolean {
    return this.towerLightOn;
  }

  update(delta: number): void {
    // cancela animada
    if (this.gateOpen !== this.gateTarget) {
      const dir = Math.sign(this.gateTarget - this.gateOpen);
      this.gateOpen += dir * delta * 1.2;
      this.gateOpen = Math.max(0, Math.min(1, this.gateOpen));
    }
    this.gateBarrier.rotation.z = -this.gateOpen * (Math.PI / 2.2);
  }
}
