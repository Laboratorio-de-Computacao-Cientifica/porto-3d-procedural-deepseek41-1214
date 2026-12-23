import * as THREE from "three";
import type { SceneManager } from "./SceneManager.ts";
import type { CameraManager } from "./CameraManager.ts";
import type { EventBus } from "./EventBus.ts";

/**
 * Raycasting, seleção, destaque visual e eventos de ponteiro.
 */
export class InteractionManager {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private selectedId: string | null = null;
  private highlightBox: THREE.BoxHelper | null = null;
  private downPos = { x: 0, y: 0 };
  private pointerDown = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private sceneManager: SceneManager,
    private cameraManager: CameraManager,
    private bus: EventBus,
  ) {
    this.highlightBox = new THREE.BoxHelper(new THREE.Object3D(), 0x4fd8ff);
    this.highlightBox.visible = false;
    (this.highlightBox.material as THREE.LineBasicMaterial).depthTest = false;
    this.highlightBox.renderOrder = 999;
    this.sceneManager.scene.add(this.highlightBox);

    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("dblclick", this.onDoubleClick);
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDown = true;
    this.downPos = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    const dx = e.clientX - this.downPos.x;
    const dy = e.clientY - this.downPos.y;
    if (Math.hypot(dx, dy) > 5) return; // arrastou: não é clique
    if (e.button !== 0) return;
    this.pick(e.clientX, e.clientY);
  };

  private onDoubleClick = (e: MouseEvent): void => {
    const id = this.pickAt(e.clientX, e.clientY);
    if (id) this.focusEntity(id);
  };

  private updatePointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickAt(clientX: number, clientY: number): string | null {
    this.updatePointer(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.cameraManager.camera);
    const hits = this.raycaster.intersectObjects(this.sceneManager.getPickables(), false);
    for (const hit of hits) {
      const id = this.sceneManager.resolveHit(hit);
      if (id) return id;
    }
    return null;
  }

  private pick(clientX: number, clientY: number): void {
    const id = this.pickAt(clientX, clientY);
    this.select(id);
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.refreshHighlight();
    this.bus.emit("SELECTION_CHANGED", id);
  }

  getSelectedId(): string | null {
    return this.selectedId;
  }

  focusEntity(id: string): void {
    const entity = this.sceneManager.getEntity(id);
    if (!entity) return;
    const root = this.sceneManager.getEntityRoot(id);
    if (root) {
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const dist = Math.max(24, Math.max(size.x, size.y, size.z) * 1.6);
      this.cameraManager.focusOn(center, dist);
      return;
    }
    const inst = this.sceneManager.getEntityInstance(id);
    if (inst) {
      const pos = this.sceneManager.getInstanceWorldPosition(inst.mesh, inst.index);
      if (pos) this.cameraManager.focusOn(pos, 34);
    }
  }

  /** Atualiza o destaque quando o objeto selecionado se move. */
  update(): void {
    if (!this.selectedId || !this.highlightBox?.visible) return;
    this.refreshHighlight();
  }

  private refreshHighlight(): void {
    if (!this.highlightBox) return;
    if (!this.selectedId) {
      this.highlightBox.visible = false;
      return;
    }
    const root = this.sceneManager.getEntityRoot(this.selectedId);
    if (root) {
      this.highlightBox.setFromObject(root);
      this.highlightBox.visible = true;
      return;
    }
    const inst = this.sceneManager.getEntityInstance(this.selectedId);
    if (inst) {
      const pos = this.sceneManager.getInstanceWorldPosition(inst.mesh, inst.index);
      if (pos) {
        const proxy = new THREE.Object3D();
        proxy.position.copy(pos);
        proxy.scale.set(12.6, 3.0, 2.8);
        proxy.updateMatrixWorld(true);
        this.highlightBox.setFromObject(proxy);
        this.highlightBox.visible = true;
        return;
      }
    }
    this.highlightBox.visible = false;
  }

  dispose(): void {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("dblclick", this.onDoubleClick);
    this.highlightBox?.geometry.dispose();
  }
}
