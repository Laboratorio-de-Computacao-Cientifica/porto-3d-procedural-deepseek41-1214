import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { ContainerFactory, CONTAINER_PALETTE } from "../container/ContainerFactory.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";
import type { ContainerData } from "../../types/index.ts";

export interface ShipConfig {
  length: number;
  beam: number;
  hullHeight: number;
  containerRows: number;
  containerColumns: number;
  containerLevels: number;
  hullColor: number;
  deckColor: number;
  seed: number;
}

export const DEFAULT_SHIP_CONFIG: ShipConfig = {
  length: 160,
  beam: 25,
  hullHeight: 8,
  containerRows: 7,
  containerColumns: 9,
  containerLevels: 3,
  hullColor: 0x1d3f63,
  deckColor: 0x4a5058,
  seed: 2026,
};

const DECK_Y = 8;
const KEEL_Y = -6;
const WATERLINE = 0;

function smoothstep(k: number): number {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
}

/** Meia-boca normalizada (0..1) ao longo do comprimento. t=-1 popa, t=1 proa. */
function halfWidthAt(t: number): number {
  if (t < -0.78) {
    const k = (t + 1) / 0.22;
    return 0.62 + 0.38 * smoothstep(k);
  }
  if (t > 0.32) {
    const k = (t - 0.32) / 0.68;
    return 1 - 0.95 * Math.pow(k, 1.7);
  }
  return 1;
}

/** Quilha ao longo do comprimento (sobe na proa e levemente na popa). */
function keelYAt(t: number): number {
  if (t > 0.55) {
    const k = (t - 0.55) / 0.45;
    return KEEL_Y + 5.2 * Math.pow(k, 1.6);
  }
  if (t < -0.9) {
    const k = (-0.9 - t) / 0.1;
    return KEEL_Y + 1.2 * k;
  }
  return KEEL_Y;
}

/** Perfil transversal normalizado: [z, y] de bombordo a estibordo. */
const SECTION: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, 0.8],
  [0.995, 0.58],
  [0.96, 0.36],
  [0.88, 0.18],
  [0.72, 0.06],
  [0.45, 0.01],
  [0, 0],
  [-0.45, 0.01],
  [-0.72, 0.06],
  [-0.88, 0.18],
  [-0.96, 0.36],
  [-0.995, 0.58],
  [-1, 0.8],
  [-1, 1],
];

const STATIONS = 72;

/**
 * Navio porta-contêineres procedural.
 * Casco gerado por loft de seções transversais com cores por vértice
 * (obra viva vermelha, linha d'água branca, obra morta azul-marinho).
 */
export class Ship {
  readonly group = new THREE.Group();
  readonly config: ShipConfig;
  readonly containers: ContainerData[] = [];

  private hullGroup = new THREE.Group();
  private radar: THREE.Object3D | null = null;
  private navLights: THREE.Mesh[] = [];
  private antennae: THREE.Object3D[] = [];
  private containerMeshes: THREE.InstancedMesh[] = [];
  private time = 0;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
    private containerFactory: ContainerFactory,
    config: Partial<ShipConfig> = {},
  ) {
    this.config = { ...DEFAULT_SHIP_CONFIG, ...config };
    this.group.name = "ship";
    this.group.position.set(WORLD.shipX, 0, WORLD.shipZ);
    this.group.add(this.hullGroup);

    this.buildHull();
    this.buildDeck();
    this.buildSuperstructure();
    this.buildDeckEquipment();
    this.buildContainers();
    this.buildMooringLines();

    // preserva partes animadas e funde o restante por material
    if (this.radar) this.radar.userData.noMerge = true;
    for (const a of this.antennae) a.userData.noMerge = true;
    mergeStaticGroup(this.hullGroup);
  }

  // ---------------------------------------------------------------- casco

  private buildHull(): void {
    const { length, beam } = this.config;
    const halfL = length / 2;
    const halfB = beam / 2;
    const S = SECTION.length;

    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const cRed = new THREE.Color(0x8f2f24);
    const cWhite = new THREE.Color(0xd6d6ce);
    const cNavy = new THREE.Color(this.config.hullColor);
    const cDark = new THREE.Color(0x14283f);

    for (let i = 0; i <= STATIONS; i++) {
      const t = -1 + (2 * i) / STATIONS;
      const x = t * halfL;
      const hw = halfWidthAt(t) * halfB;
      const keel = keelYAt(t);
      for (let j = 0; j < S; j++) {
        const [zn, yn] = SECTION[j]!;
        const z = zn * hw;
        const y = keel + yn * (DECK_Y - keel);
        positions.push(x, y, z);

        let c: THREE.Color;
        if (y < WATERLINE - 0.35) c = cRed;
        else if (y < WATERLINE + 0.45) c = cWhite;
        else if (y > DECK_Y - 1.2) c = cDark;
        else c = cNavy;
        colors.push(c.r, c.g, c.b);
      }
    }

    for (let i = 0; i < STATIONS; i++) {
      for (let j = 0; j < S - 1; j++) {
        const a = i * S + j;
        const b = (i + 1) * S + j;
        const c = (i + 1) * S + j + 1;
        const d = i * S + j + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.35,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const hull = new THREE.Mesh(geometry, material);
    hull.castShadow = true;
    hull.receiveShadow = true;
    hull.name = "hull";
    this.hullGroup.add(hull);

    // bulbo de proa
    const bulb = new THREE.Mesh(this.geo.sphere(2.6, 14), this.mat.paintedSteel(0x8f2f24, 0.6, 0.3));
    bulb.scale.set(2.4, 0.85, 0.9);
    bulb.position.set(halfL - 3.5, -3.4, 0);
    this.hullGroup.add(bulb);

    // marcas de calado (draft marks) estilizadas
    const markMat = this.mat.paintedSteel(0xe8e8e0, 0.8, 0.1);
    for (let k = 0; k < 5; k++) {
      for (const side of [-1, 1]) {
        const mark = new THREE.Mesh(this.geo.box(0.5, 0.16, 0.06), markMat);
        mark.position.set(halfL * 0.55, -1.2 + k * 1.1, side * (halfB * 0.985));
        this.hullGroup.add(mark);
      }
    }

    // identificação visual fictícia no casco
    const nameMat = this.mat.sign("PORTO LINE", "#1d3f63", "#e8f0f8");
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(this.geo.plane(26, 4.2), nameMat);
      plate.position.set(-halfL * 0.18, 4.2, side * (halfB * 0.995));
      plate.rotation.y = side > 0 ? 0 : Math.PI;
      this.hullGroup.add(plate);
    }
  }

  private buildDeck(): void {
    const { length, beam } = this.config;
    const halfL = length / 2;
    const halfB = beam / 2;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= STATIONS; i++) {
      const t = -1 + (2 * i) / STATIONS;
      const x = t * halfL;
      const hw = halfWidthAt(t) * halfB * 0.985;
      positions.push(x, DECK_Y, hw, x, DECK_Y, -hw);
    }
    for (let i = 0; i < STATIONS; i++) {
      const a = i * 2;
      const b = (i + 1) * 2;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const deck = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: this.config.deckColor,
        metalness: 0.5,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    deck.receiveShadow = true;
    deck.name = "deck";
    this.hullGroup.add(deck);

    // borda de proteção (bulwark) ao longo do convés
    const railMat = this.mat.paintedSteel(0x2a3a4a, 0.5, 0.6);
    for (const side of [-1, 1]) {
      for (let i = 0; i < STATIONS; i += 2) {
        const t0 = -1 + (2 * i) / STATIONS;
        const t1 = -1 + (2 * (i + 2)) / STATIONS;
        const x0 = t0 * halfL;
        const x1 = t1 * halfL;
        const z0 = side * halfWidthAt(t0) * halfB * 0.97;
        const z1 = side * halfWidthAt(t1) * halfB * 0.97;
        const seg = this.geo.beamBetween(
          new THREE.Vector3(x0, DECK_Y + 0.55, z0),
          new THREE.Vector3(x1, DECK_Y + 0.55, z1),
          0.12,
          railMat,
          0.12,
        );
        this.hullGroup.add(seg);
      }
    }
  }

  // ------------------------------------------------------- superestrutura

  private buildSuperstructure(): void {
    const { length, beam } = this.config;
    const halfL = length / 2;
    const halfB = beam / 2;
    const baseX = -halfL + 26;
    const blockW = 22;
    const blockL = 26;
    const blockH = 15;

    const white = this.mat.paintedSteel(0xe4e6e8, 0.55, 0.25);
    const dark = this.mat.paintedSteel(0x2b3440, 0.6, 0.4);

    // bloco de acomodações
    const block = new THREE.Mesh(this.geo.box(blockL, blockH, blockW), white);
    block.position.set(baseX, DECK_Y + blockH / 2, 0);
    block.castShadow = true;
    block.receiveShadow = true;
    this.hullGroup.add(block);

    // faixas de janelas nos dois lados
    const winMat = this.mat.buildingWindows(8, 4);
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(this.geo.plane(blockL * 0.86, blockH * 0.72), winMat);
      win.position.set(baseX, DECK_Y + blockH * 0.52, side * (blockW / 2 + 0.06));
      win.rotation.y = side > 0 ? 0 : Math.PI;
      this.hullGroup.add(win);
    }
    // janelas na face de proa do bloco
    const winFront = new THREE.Mesh(this.geo.plane(blockW * 0.8, blockH * 0.7), winMat);
    winFront.position.set(baseX + blockL / 2 + 0.06, DECK_Y + blockH * 0.52, 0);
    winFront.rotation.y = Math.PI / 2;
    this.hullGroup.add(winFront);

    // passarelas externas
    for (let level = 1; level <= 3; level++) {
      const y = DECK_Y + level * 4.2;
      for (const side of [-1, 1]) {
        const walk = new THREE.Mesh(this.geo.box(blockL + 1.2, 0.16, 1.4), dark);
        walk.position.set(baseX, y, side * (blockW / 2 + 0.7));
        this.hullGroup.add(walk);
        const rail = this.geo.railing(blockL + 1.2, 1.0, dark);
        rail.position.set(baseX, y + 0.08, side * (blockW / 2 + 1.35));
        this.hullGroup.add(rail);
      }
    }

    // escadas externas
    for (const side of [-1, 1]) {
      const ladder = this.geo.ladder(blockH, 0.9, dark);
      ladder.position.set(baseX - blockL / 2 - 0.6, DECK_Y, side * (blockW / 2 - 1.5));
      this.hullGroup.add(ladder);
    }

    // ponte de comando (bridge) — mais larga, com janelas panorâmicas
    const bridgeY = DECK_Y + blockH;
    const bridge = new THREE.Mesh(this.geo.box(11, 3.6, blockW + 3), white);
    bridge.position.set(baseX + blockL / 2 - 4, bridgeY + 1.8, 0);
    bridge.castShadow = true;
    this.hullGroup.add(bridge);

    const glassMat = this.mat.glass(0.7);
    const bridgeGlass = new THREE.Mesh(this.geo.box(11.2, 1.9, blockW + 3.2), glassMat);
    bridgeGlass.position.set(baseX + blockL / 2 - 4, bridgeY + 2.1, 0);
    this.hullGroup.add(bridgeGlass);

    // teto da ponte + guarda-corpo
    const roof = new THREE.Mesh(this.geo.box(12, 0.3, blockW + 4), dark);
    roof.position.set(baseX + blockL / 2 - 4, bridgeY + 3.75, 0);
    this.hullGroup.add(roof);
    for (const side of [-1, 1]) {
      const rail = this.geo.railing(12, 1.0, dark);
      rail.position.set(baseX + blockL / 2 - 4, bridgeY + 3.9, side * (blockW / 2 + 1.9));
      this.hullGroup.add(rail);
    }

    // chaminé (funnel)
    const funnel = new THREE.Mesh(this.geo.box(6, 8, 7), white);
    funnel.position.set(baseX - 8, bridgeY + 4, 0);
    funnel.castShadow = true;
    this.hullGroup.add(funnel);
    const funnelBand = new THREE.Mesh(this.geo.box(6.2, 1.6, 7.2), this.mat.paintedSteel(0x8f2f24, 0.6, 0.3));
    funnelBand.position.set(baseX - 8, bridgeY + 6.4, 0);
    this.hullGroup.add(funnelBand);
    const funnelTop = new THREE.Mesh(this.geo.box(5.4, 1.2, 6.4), dark);
    funnelTop.position.set(baseX - 8, bridgeY + 8.4, 0);
    this.hullGroup.add(funnelTop);

    // mastro + radar
    const mast = new THREE.Mesh(this.geo.cylinder(0.22, 0.3, 12, 8), dark);
    mast.position.set(baseX + blockL / 2 - 4, bridgeY + 9.5, 0);
    this.hullGroup.add(mast);

    const radarBase = new THREE.Mesh(this.geo.cylinder(0.5, 0.5, 0.4, 10), dark);
    radarBase.position.set(baseX + blockL / 2 - 4, bridgeY + 12.2, 0);
    this.hullGroup.add(radarBase);

    const radar = new THREE.Group();
    const radarBar = new THREE.Mesh(this.geo.box(4.2, 0.28, 0.5), this.mat.paintedSteel(0xd8d8d0, 0.5, 0.4));
    radar.add(radarBar);
    radar.position.set(baseX + blockL / 2 - 4, bridgeY + 12.6, 0);
    this.hullGroup.add(radar);
    this.radar = radar;

    // antenas
    for (const [dx, h] of [
      [0, 5],
      [-2.5, 3.5],
      [2.5, 3.5],
    ] as const) {
      const ant = new THREE.Mesh(this.geo.cylinder(0.06, 0.06, h, 5), dark);
      ant.position.set(baseX + blockL / 2 - 4 + dx, bridgeY + 12.5 + h / 2, 0);
      this.hullGroup.add(ant);
      this.antennae.push(ant);
    }

    // botes salva-vidas
    for (const side of [-1, 1]) {
      const boat = new THREE.Mesh(this.geo.cylinder(1.1, 1.1, 5.5, 10), this.mat.paintedSteel(0xe06a1c, 0.6, 0.2));
      boat.rotation.x = Math.PI / 2;
      boat.position.set(baseX + 2, DECK_Y + 9.5, side * (blockW / 2 + 1.6));
      boat.castShadow = true;
      this.hullGroup.add(boat);
    }

    // luzes de navegação
    const navSpecs: Array<[number, number, number, number]> = [
      [baseX + blockL / 2 - 4, bridgeY + 13.4, 0, 0xffffff],
      [baseX + blockL / 2 - 4, bridgeY + 11.6, 3.2, 0x2fbf5f],
      [baseX + blockL / 2 - 4, bridgeY + 11.6, -3.2, 0xe03a2f],
    ];
    for (const [x, y, z, color] of navSpecs) {
      const light = new THREE.Mesh(this.geo.sphere(0.32, 8), this.mat.emissive(color, 2.4));
      light.position.set(x, y, z);
      this.hullGroup.add(light);
      this.navLights.push(light);
    }

    // luzes de convés (pequenas, emissivas)
    for (let i = 0; i < 6; i++) {
      const x = -halfL + 40 + i * 18;
      for (const side of [-1, 1]) {
        const lamp = new THREE.Mesh(this.geo.sphere(0.22, 6), this.mat.emissive(0xffe0a0, 1.6));
        lamp.position.set(x, DECK_Y + 6.5, side * (halfB * 0.9));
        this.hullGroup.add(lamp);
      }
    }
  }

  // ------------------------------------------------------- equipamentos

  private buildDeckEquipment(): void {
    const { length, beam } = this.config;
    const halfL = length / 2;
    const halfB = beam / 2;
    const dark = this.mat.darkSteel();

    // cabeços de amarração
    for (const x of [-halfL + 8, -halfL + 20, halfL - 22, halfL - 10]) {
      for (const side of [-1, 1]) {
        const bollard = new THREE.Mesh(this.geo.cylinder(0.35, 0.4, 0.9, 8), dark);
        bollard.position.set(x, DECK_Y + 0.45, side * (halfB * 0.86));
        this.hullGroup.add(bollard);
      }
    }

    // guinchos
    for (const x of [-halfL + 14, halfL - 16]) {
      const winch = new THREE.Mesh(this.geo.box(2.4, 1.6, 2.0), this.mat.paintedSteel(0x3a4a5a, 0.6, 0.5));
      winch.position.set(x, DECK_Y + 0.8, 0);
      winch.castShadow = true;
      this.hullGroup.add(winch);
    }

    // tampas de porão (hatch covers) sob as pilhas
    const hatchMat = this.mat.paintedSteel(0x3f4a55, 0.7, 0.4);
    for (let i = 0; i < 9; i++) {
      const x = -halfL + 46 + i * 12.2;
      const hatch = new THREE.Mesh(this.geo.box(11.4, 0.5, beam * 0.78), hatchMat);
      hatch.position.set(x, DECK_Y + 0.25, 0);
      hatch.receiveShadow = true;
      this.hullGroup.add(hatch);
    }

    // sinalização horizontal no convés
    const stripeMat = this.mat.paintedSteel(0xd8b21c, 0.8, 0.1);
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(this.geo.box(length * 0.62, 0.06, 0.35), stripeMat);
      stripe.position.set(-halfL + 78, DECK_Y + 0.55, side * (halfB * 0.62));
      this.hullGroup.add(stripe);
    }
  }

  // ------------------------------------------------------- contêineres

  private buildContainers(): void {
    const { length, containerRows, containerColumns, containerLevels } = this.config;
    const halfL = length / 2;

    // PRNG local determinístico derivado da seed do navio
    let state = (this.config.seed ^ 0x9e3779b9) >>> 0;
    const next = (): number => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const bayStart = -halfL + 44;
    const bayStep = 12.4;
    const rowStep = 2.5;
    const levelStep = 2.62;

    const slots: Array<{ x: number; y: number; z: number; color: number; level: number }> = [];
    for (let c = 0; c < containerColumns; c++) {
      for (let r = 0; r < containerRows; r++) {
        const maxLevel = Math.max(1, Math.min(containerLevels, 1 + Math.floor(next() * containerLevels)));
        for (let l = 0; l < maxLevel; l++) {
          const x = bayStart + c * bayStep;
          const z = (r - (containerRows - 1) / 2) * rowStep;
          const y = DECK_Y + 0.5 + levelStep * (l + 0.5);
          const color = CONTAINER_PALETTE[Math.floor(next() * CONTAINER_PALETTE.length)]!;
          slots.push({ x, y, z, color, level: l });
        }
      }
    }

    const mesh = this.containerFactory.createInstanced("40ft", slots.length);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    slots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHex(s.color);
      mesh.setColorAt(i, color);
      this.containers.push({
        id: `SHIP-${String(i).padStart(4, "0")}`,
        type: "40ft",
        color: s.color,
        location: "ship",
        position: { x: s.x + WORLD.shipX, y: s.y, z: s.z + WORLD.shipZ },
        status: "stored",
        rotationY: 0,
      });
    });
    mesh.count = slots.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.hullGroup.add(mesh);
    this.containerMeshes.push(mesh);
  }

  // ------------------------------------------------------- amarras

  private buildMooringLines(): void {
    const { length, beam } = this.config;
    const halfL = length / 2;
    const halfB = beam / 2;
    const ropeMat = this.mat.paintedSteel(0x2a2a2a, 0.9, 0.1);

    // pontos de amarração no cais (mundo) convertidos para o espaço local do navio
    const quayZ = WORLD.quayEdgeZ - 2;
    const localQuayZ = quayZ - WORLD.shipZ;
    const anchors: Array<[number, number]> = [
      [-halfL + 8, -halfB * 0.86],
      [-halfL + 20, -halfB * 0.86],
      [halfL - 22, -halfB * 0.86],
      [halfL - 10, -halfB * 0.86],
    ];
    for (const [x, z] of anchors) {
      const from = new THREE.Vector3(x, DECK_Y + 0.9, z);
      const to = new THREE.Vector3(x + (x < 0 ? -6 : 6), 2.6, localQuayZ);
      const cable = this.geo.cableCurve(from, to, 1.4, 0.09, ropeMat);
      this.hullGroup.add(cable);
    }
  }

  // ------------------------------------------------------- animação

  update(delta: number): void {
    this.time += delta;
    // oscilação vertical e inclinação discretas
    this.hullGroup.position.y = Math.sin(this.time * 0.55) * 0.14;
    this.hullGroup.rotation.z = Math.sin(this.time * 0.37) * 0.0035;
    this.hullGroup.rotation.x = Math.sin(this.time * 0.29 + 1.2) * 0.0025;

    if (this.radar) this.radar.rotation.y += delta * 0.9;

    for (let i = 0; i < this.antennae.length; i++) {
      const a = this.antennae[i]!;
      a.rotation.z = Math.sin(this.time * 1.6 + i) * 0.02;
    }

    // piscamento das luzes de navegação
    const blink = Math.sin(this.time * 2.2) > 0.4 ? 2.6 : 0.35;
    for (const light of this.navLights) {
      const m = light.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = blink;
    }
  }

  /** Posição do centro do navio no mundo. */
  getCenter(): THREE.Vector3 {
    return new THREE.Vector3(WORLD.shipX, DECK_Y + 6, WORLD.shipZ);
  }

  dispose(): void {
    for (const m of this.containerMeshes) m.dispose();
    this.containerMeshes = [];
  }
}
