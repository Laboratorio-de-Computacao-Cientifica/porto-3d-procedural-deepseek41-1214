import * as THREE from "three";
import type { LayerId, LayerKey, SelectableEntity } from "../types/index.ts";

/**
 * Gerencia a cena, os grupos por camada e o registro de entidades selecionáveis.
 */
export class SceneManager {
  readonly scene = new THREE.Scene();
  readonly layers: Record<LayerKey, THREE.Group>;
  private selectables = new Map<string, SelectableEntity>();
  private pickables: THREE.Object3D[] = [];
  private entityRoots = new Map<string, THREE.Object3D>();
  /** Mapeia InstancedMesh → (instanceId → entityId) para seleção de instâncias. */
  private instanceEntities = new Map<THREE.InstancedMesh, Map<number, string>>();
  /** Mapeia entityId → instância (mesh + índice) para foco/destaque. */
  private entityInstances = new Map<string, { mesh: THREE.InstancedMesh; index: number }>();

  constructor() {
    this.scene.background = new THREE.Color(0x0a1420);
    this.layers = {
      ship: new THREE.Group(),
      crane: new THREE.Group(),
      containers: new THREE.Group(),
      vehicles: new THREE.Group(),
      buildings: new THREE.Group(),
      lighting: new THREE.Group(),
      signage: new THREE.Group(),
      marine: new THREE.Group(),
      decor: new THREE.Group(),
    };
    for (const [key, group] of Object.entries(this.layers)) {
      group.name = `layer:${key}`;
      this.scene.add(group);
    }
  }

  /** Adiciona um objeto à camada indicada. */
  add(layer: LayerKey, object: THREE.Object3D): void {
    this.layers[layer].add(object);
  }

  /** Registra uma entidade selecionável e marca sua raiz para raycasting. */
  registerEntity(entity: SelectableEntity, root: THREE.Object3D): void {
    this.selectables.set(entity.info.id, entity);
    this.entityRoots.set(entity.info.id, root);
    root.traverse((obj) => {
      obj.userData.entityId = entity.info.id;
      if ((obj as THREE.Mesh).isMesh) this.pickables.push(obj);
    });
  }

  /** Registra um InstancedMesh cujas instâncias são entidades selecionáveis. */
  registerInstancedEntities(
    mesh: THREE.InstancedMesh,
    entities: Array<{ index: number; entity: SelectableEntity }>,
  ): void {
    const map = new Map<number, string>();
    for (const { index, entity } of entities) {
      this.selectables.set(entity.info.id, entity);
      map.set(index, entity.info.id);
      this.entityInstances.set(entity.info.id, { mesh, index });
    }
    this.instanceEntities.set(mesh, map);
    this.pickables.push(mesh);
  }

  getEntityInstance(id: string): { mesh: THREE.InstancedMesh; index: number } | undefined {
    return this.entityInstances.get(id);
  }

  /** Resolve o id de entidade de um hit de raycast (inclui instâncias). */
  resolveHit(hit: THREE.Intersection): string | null {
    const obj = hit.object;
    if ((obj as THREE.InstancedMesh).isInstancedMesh && hit.instanceId !== undefined) {
      const map = this.instanceEntities.get(obj as THREE.InstancedMesh);
      const id = map?.get(hit.instanceId);
      if (id) return id;
    }
    return (obj.userData.entityId as string | undefined) ?? null;
  }

  /** Posição mundial de uma instância (para foco de câmera). */
  getInstanceWorldPosition(mesh: THREE.InstancedMesh, index: number): THREE.Vector3 | null {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(index, matrix);
    const pos = new THREE.Vector3().setFromMatrixPosition(matrix);
    return mesh.localToWorld(pos);
  }

  getEntity(id: string): SelectableEntity | undefined {
    return this.selectables.get(id);
  }

  getEntityRoot(id: string): THREE.Object3D | undefined {
    return this.entityRoots.get(id);
  }

  getPickables(): THREE.Object3D[] {
    return this.pickables;
  }

  /** Remove uma entidade do registro (usado ao regenerar o cenário). */
  unregisterEntity(id: string): void {
    this.selectables.delete(id);
    const root = this.entityRoots.get(id);
    if (root) {
      this.pickables = this.pickables.filter((p) => {
        let inside = false;
        root.traverse((o) => {
          if (o === p) inside = true;
        });
        return !inside;
      });
      this.entityRoots.delete(id);
    }
  }

  /** Limpa todos os grupos de camada e o registro de entidades. */
  clear(): void {
    for (const group of Object.values(this.layers)) {
      group.clear();
    }
    this.selectables.clear();
    this.entityRoots.clear();
    this.instanceEntities.clear();
    this.entityInstances.clear();
    this.pickables = [];
  }

  setLayerVisible(layer: LayerKey, visible: boolean): void {
    this.layers[layer].visible = visible;
  }

  getLayerVisibility(): LayerId {
    return {
      ship: this.layers.ship.visible,
      crane: this.layers.crane.visible,
      containers: this.layers.containers.visible,
      vehicles: this.layers.vehicles.visible,
      buildings: this.layers.buildings.visible,
      lighting: this.layers.lighting.visible,
      signage: this.layers.signage.visible,
      marine: this.layers.marine.visible,
      decor: this.layers.decor.visible,
    };
  }
}
