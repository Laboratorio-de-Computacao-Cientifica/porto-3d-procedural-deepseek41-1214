import * as THREE from "three";
import { CONTAINER_DIMS } from "../../config/sceneConfig.ts";
import type { ContainerType } from "../../types/index.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";

/** Paleta industrial equilibrada (sem saturação excessiva). */
export const CONTAINER_PALETTE = [
  0x2f5d8a, // azul industrial
  0x8a3a2c, // vermelho oxidado
  0x2f6b45, // verde
  0xb5651d, // laranja
  0xc9a227, // amarelo
  0x7a8088, // cinza
  0xd8d8d2, // branco sujo
  0x1f5f6b, // azul-petróleo
  0x6b4a2f, // marrom metálico
] as const;

export interface ContainerMeshOptions {
  type: ContainerType;
  color: number;
  /** Adiciona portas detalhadas na face traseira (containers individuais). */
  withDoors?: boolean;
  /** Adiciona reforços de canto (containers individuais). */
  withCorners?: boolean;
}

/**
 * Constrói contêineres marítimos procedurais.
 * Containers em massa usam InstancedMesh; containers individuais (guindaste,
 * caminhões) recebem portas e reforços de canto.
 */
export class ContainerFactory {
  private instancedGeometries = new Map<ContainerType, THREE.BufferGeometry>();

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
  ) {}

  /** Geometria base do corpo (compartilhada). */
  bodyGeometry(type: ContainerType): THREE.BufferGeometry {
    const d = CONTAINER_DIMS[type];
    return this.geo.box(d.length, d.height, d.width);
  }

  /** Material único para instanciamento (cor vem de instanceColor). */
  instancedMaterial(): THREE.MeshStandardMaterial {
    return this.mat.containerSide(0xffffff);
  }

  /** Cria um contêiner individual detalhado. */
  create(options: ContainerMeshOptions): THREE.Group {
    const { type, color, withDoors = true, withCorners = true } = options;
    const d = CONTAINER_DIMS[type];
    const group = new THREE.Group();
    group.name = `container:${type}`;

    const sideMat = this.mat.containerSide(color);
    const doorMat = this.mat.containerDoors(color);
    const topMat = this.mat.paintedSteel(color, 0.7, 0.3);
    const materials = [doorMat, sideMat, topMat, topMat, sideMat, sideMat];

    const body = new THREE.Mesh(this.bodyGeometry(type), materials);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    if (withCorners) {
      const cornerMat = this.mat.darkSteel();
      const cw = 0.18;
      const ch = 0.22;
      const cd = 0.18;
      const hx = d.length / 2 - cw / 2;
      const hy = d.height / 2 - ch / 2;
      const hz = d.width / 2 - cd / 2;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const corner = new THREE.Mesh(this.geo.box(cw, ch, cd), cornerMat);
            corner.position.set(sx * hx, sy * hy, sz * hz);
            group.add(corner);
          }
        }
      }
    }

    if (withDoors) {
      // barras de travamento em relevo na face traseira (-x)
      const barMat = this.mat.galvanized();
      for (const z of [-d.width * 0.28, d.width * 0.28]) {
        const bar = new THREE.Mesh(this.geo.box(0.06, d.height * 0.86, 0.06), barMat);
        bar.position.set(-d.length / 2 - 0.04, 0, z);
        group.add(bar);
      }
    }

    return group;
  }

  /** Cria um InstancedMesh para um lote de containers do mesmo tipo. */
  createInstanced(type: ContainerType, count: number): THREE.InstancedMesh {
    const d = CONTAINER_DIMS[type];
    let geometry = this.instancedGeometries.get(type);
    if (!geometry) {
      geometry = new THREE.BoxGeometry(d.length, d.height, d.width);
      this.instancedGeometries.set(type, geometry);
    }
    const mesh = new THREE.InstancedMesh(geometry, this.instancedMaterial(), count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    return mesh;
  }

  dispose(): void {
    for (const g of this.instancedGeometries.values()) g.dispose();
    this.instancedGeometries.clear();
  }
}
