import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { SeededRandom } from "../../procedural/SeededRandom.ts";
import { ContainerFactory, CONTAINER_PALETTE } from "./ContainerFactory.ts";
import type { ContainerData, ContainerType } from "../../types/index.ts";

interface Slot {
  key: string;
  x: number;
  z: number;
  level: number;
  occupied: boolean;
}

/**
 * Pátio logístico de contêineres com sistema de ocupação de posições.
 * Usa InstancedMesh por tipo para reduzir draw calls.
 */
export class ContainerYard {
  readonly group = new THREE.Group();
  readonly containers: ContainerData[] = [];

  private slots = new Map<string, Slot>();
  private meshes = new Map<ContainerType, THREE.InstancedMesh>();
  private counts = new Map<ContainerType, number>();
  private dummy = new THREE.Object3D();
  private color = new THREE.Color();

  constructor(
    _geo: GeometryFactory,
    _mat: MaterialFactory,
    private containerFactory: ContainerFactory,
    private seed: number,
    private containerCount: number,
    private maxStackHeight: number,
  ) {
    this.group.name = "container-yard";
    this.build();
  }

  private build(): void {
    const rng = new SeededRandom(this.seed ^ 0x51ed270b);

    // Blocos do pátio: fileiras ao longo de x, corredores entre blocos.
    const bayLength = 12.6;
    const rowWidth = 2.6;
    const levelHeight = 2.62;
    const aisleX = 7;
    const aisleZ = 8;
    const baysPerBlock = 3;
    const rowsPerBlock = 4;
    const blockWidthX = baysPerBlock * bayLength;
    const blockDepthZ = rowsPerBlock * rowWidth;

    const startX = WORLD.yardMinX + 6;
    const startZ = WORLD.yardMinZ + 8;
    const blockCols = Math.max(1, Math.floor((WORLD.yardMaxX - startX + aisleX) / (blockWidthX + aisleX)));
    const blockRows = Math.max(1, Math.floor((WORLD.yardMaxZ - startZ + aisleZ) / (blockDepthZ + aisleZ)));

    const types: ContainerType[] = ["40ft", "40ft", "40ft", "20ft", "high-cube", "reefer"];

    // 1) preenche blocos de forma organizada (fileiras/colunas/pilhas)
    const candidates: Array<{ x: number; z: number; level: number; type: ContainerType; color: number }> = [];
    const fillProbability = 0.82;
    for (let br = 0; br < blockRows; br++) {
      for (let bc = 0; bc < blockCols; bc++) {
        const bx = startX + bc * (blockWidthX + aisleX);
        const bz = startZ + br * (blockDepthZ + aisleZ);

        for (let bay = 0; bay < baysPerBlock; bay++) {
          const x = bx + bay * bayLength + bayLength / 2;
          // corredor da via de acesso norte-sul (portaria → cais)
          if (x > -10 && x < 18) continue;
          for (let row = 0; row < rowsPerBlock; row++) {
            if (!rng.chance(fillProbability)) continue;
            const z = bz + row * rowWidth + rowWidth / 2;
            // corredor da via leste-oeste (z = 14)
            if (Math.abs(z - 14) < 9.5) continue;
            const stack = rng.int(1, this.maxStackHeight);
            for (let level = 0; level < stack; level++) {
              const type = rng.pick(types);
              const color = rng.pick(CONTAINER_PALETTE);
              candidates.push({ x, z, level, type, color });
            }
          }
        }
      }
    }

    // 2) limita ao total configurado, preservando a ordem dos blocos
    const selected = candidates.slice(0, Math.min(this.containerCount, candidates.length));

    // 3) ordena por tipo para preencher os InstancedMesh
    const byType = new Map<ContainerType, typeof selected>();
    for (const s of selected) {
      const list = byType.get(s.type) ?? [];
      list.push(s);
      byType.set(s.type, list);
    }

    for (const [type, list] of byType) {
      const mesh = this.containerFactory.createInstanced(type, list.length);
      list.forEach((s, i) => {
        const y = WORLD.groundY + levelHeight * (s.level + 0.5);
        this.dummy.position.set(s.x, y, s.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
        this.color.setHex(s.color);
        mesh.setColorAt(i, this.color);

        const key = `yard:${s.x.toFixed(1)}:${s.z.toFixed(1)}:${s.level}`;
        this.slots.set(key, { key, x: s.x, z: s.z, level: s.level, occupied: true });
        this.containers.push({
          id: `YRD-${String(this.containers.length).padStart(4, "0")}`,
          type,
          color: s.color,
          location: "yard",
          position: { x: s.x, y, z: s.z },
          status: "stored",
          rotationY: 0,
          slot: key,
        });
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.meshes.set(type, mesh);
      this.counts.set(type, list.length);
      this.group.add(mesh);
    }
  }

  /** Verifica se uma posição está livre (sistema de ocupação). */
  isSlotFree(x: number, z: number, level: number): boolean {
    const key = `yard:${x.toFixed(1)}:${z.toFixed(1)}:${level}`;
    return !this.slots.get(key)?.occupied;
  }

  /** Ocupa uma posição (retorna false se já ocupada). */
  occupy(x: number, z: number, level: number): boolean {
    const key = `yard:${x.toFixed(1)}:${z.toFixed(1)}:${level}`;
    const existing = this.slots.get(key);
    if (existing?.occupied) return false;
    this.slots.set(key, { key, x, z, level, occupied: true });
    return true;
  }

  /** Libera uma posição. */
  release(x: number, z: number, level: number): void {
    const key = `yard:${x.toFixed(1)}:${z.toFixed(1)}:${level}`;
    const existing = this.slots.get(key);
    if (existing) existing.occupied = false;
  }

  getContainerCount(): number {
    return this.containers.length;
  }

  getOccupiedSlots(): number {
    let n = 0;
    for (const s of this.slots.values()) if (s.occupied) n++;
    return n;
  }

  getMeshCounts(): Record<string, number> {
    return Object.fromEntries(this.counts);
  }

  dispose(): void {
    for (const m of this.meshes.values()) m.dispose();
    this.meshes.clear();
  }
}
