import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { CameraMode } from "../types/index.ts";

interface CinematicShot {
  position: THREE.Vector3;
  target: THREE.Vector3;
  duration: number;
}

/**
 * Gerencia câmeras: orbital (perspectiva + OrbitControls), aérea, isométrica
 * (ortográfica), cinematográfica (curva suave) e de acompanhamento.
 */
export class CameraManager {
  readonly perspective: THREE.PerspectiveCamera;
  readonly orthographic: THREE.OrthographicCamera;
  readonly controls: OrbitControls;
  private active: THREE.Camera;
  private mode: CameraMode = "orbital";

  // cinematic
  private shots: CinematicShot[] = [];
  private cinematicActive = false;
  private cinematicCurve: THREE.CatmullRomCurve3 | null = null;
  private cinematicLookCurve: THREE.CatmullRomCurve3 | null = null;
  private cinematicDuration = 0;
  private cinematicElapsed = 0;

  // follow
  private followTarget: THREE.Object3D | null = null;
  private followOffset = new THREE.Vector3(28, 18, 28);
  private followSmooth = new THREE.Vector3();

  // transitions
  private transition: {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
    t: number;
    duration: number;
  } | null = null;

  private defaultPosition = new THREE.Vector3(118, 78, 152);
  private defaultTarget = new THREE.Vector3(-4, 12, 34);

  constructor(domElement: HTMLElement) {
    const aspect = window.innerWidth / window.innerHeight;
    this.perspective = new THREE.PerspectiveCamera(48, aspect, 0.5, 3000);
    this.perspective.position.copy(this.defaultPosition);
    this.perspective.lookAt(this.defaultTarget);

    const frustum = 150;
    this.orthographic = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.5,
      3000,
    );
    this.orthographic.position.set(180, 180, 180);
    this.orthographic.lookAt(0, 0, 0);

    this.controls = new OrbitControls(this.perspective, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 520;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minPolarAngle = 0.05;
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();

    this.active = this.perspective;
    this.setupCinematicShots();
  }

  get camera(): THREE.Camera {
    return this.active;
  }

  getMode(): CameraMode {
    return this.mode;
  }

  private setupCinematicShots(): void {
    this.shots = [
      {
        position: new THREE.Vector3(150, 110, 170),
        target: new THREE.Vector3(0, 10, 30),
        duration: 7,
      },
      {
        position: new THREE.Vector3(70, 34, 118),
        target: new THREE.Vector3(-6, 16, 78),
        duration: 7,
      },
      {
        position: new THREE.Vector3(-96, 26, 122),
        target: new THREE.Vector3(-6, 14, 78),
        duration: 7,
      },
      {
        position: new THREE.Vector3(34, 44, 96),
        target: new THREE.Vector3(6, 34, 52),
        duration: 7,
      },
      {
        position: new THREE.Vector3(26, 30, 74),
        target: new THREE.Vector3(6, 26, 52),
        duration: 8,
      },
      {
        position: new THREE.Vector3(-40, 16, 30),
        target: new THREE.Vector3(-30, 6, 10),
        duration: 7,
      },
      {
        position: new THREE.Vector3(140, 96, 160),
        target: new THREE.Vector3(0, 12, 30),
        duration: 8,
      },
    ];
  }

  setMode(mode: CameraMode): void {
    if (mode === this.mode && mode !== "cinematic") return;
    this.mode = mode;
    this.cinematicActive = mode === "cinematic";
    this.followTarget = null;

    if (mode === "orbital") {
      this.active = this.perspective;
      this.controls.enabled = true;
      this.controls.target.copy(this.defaultTarget);
      this.animateTo(this.defaultPosition, this.defaultTarget, 1.2);
    } else if (mode === "aerial") {
      this.active = this.perspective;
      this.controls.enabled = true;
      this.animateTo(new THREE.Vector3(0, 210, 150), new THREE.Vector3(0, 0, 20), 1.2);
    } else if (mode === "isometric") {
      this.active = this.orthographic;
      this.controls.enabled = false;
      this.orthographic.position.set(190, 190, 190);
      this.orthographic.lookAt(0, 0, 20);
      this.orthographic.zoom = 1;
      this.orthographic.updateProjectionMatrix();
    } else if (mode === "cinematic") {
      this.active = this.perspective;
      this.controls.enabled = false;
      this.cinematicElapsed = 0;
      this.buildCinematicCurves();
    }
  }

  private buildCinematicCurves(): void {
    const positions = this.shots.map((s) => s.position);
    const targets = this.shots.map((s) => s.target);
    this.cinematicCurve = new THREE.CatmullRomCurve3(positions, true, "catmullrom", 0.35);
    this.cinematicLookCurve = new THREE.CatmullRomCurve3(targets, true, "catmullrom", 0.35);
    this.cinematicDuration = this.shots.reduce((a, s) => a + s.duration, 0);
  }

  /** Inicia acompanhamento de um objeto. */
  follow(object: THREE.Object3D, offset?: THREE.Vector3): void {
    this.mode = "follow";
    this.cinematicActive = false;
    this.active = this.perspective;
    this.controls.enabled = false;
    this.followTarget = object;
    if (offset) this.followOffset.copy(offset);
    const p = new THREE.Vector3();
    object.getWorldPosition(p);
    this.followSmooth.copy(p);
    this.perspective.position.copy(p).add(this.followOffset);
    this.perspective.lookAt(p);
  }

  stopFollow(): void {
    if (this.mode === "follow") {
      this.mode = "orbital";
      this.controls.enabled = true;
      this.controls.target.copy(this.defaultTarget);
    }
    this.followTarget = null;
  }

  /** Move suavemente a câmera para um ponto e alvo. */
  animateTo(position: THREE.Vector3, target: THREE.Vector3, duration = 1.0): void {
    this.transition = {
      fromPos: this.perspective.position.clone(),
      toPos: position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      t: 0,
      duration,
    };
  }

  /** Centraliza a câmera em um ponto do mundo. */
  focusOn(point: THREE.Vector3, distance = 60): void {
    if (this.mode === "isometric") {
      this.orthographic.position.set(point.x + 190, point.y + 190, point.z + 190);
      this.orthographic.lookAt(point);
      return;
    }
    const dir = new THREE.Vector3()
      .subVectors(this.perspective.position, this.controls.target)
      .normalize();
    const pos = point.clone().addScaledVector(dir, distance);
    this.animateTo(pos, point, 0.9);
  }

  reset(): void {
    this.mode = "orbital";
    this.cinematicActive = false;
    this.followTarget = null;
    this.active = this.perspective;
    this.controls.enabled = true;
    this.animateTo(this.defaultPosition, this.defaultTarget, 1.0);
  }

  resize(width: number, height: number): void {
    const aspect = width / height;
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    const frustum = 150;
    this.orthographic.left = (-frustum * aspect) / 2;
    this.orthographic.right = (frustum * aspect) / 2;
    this.orthographic.top = frustum / 2;
    this.orthographic.bottom = -frustum / 2;
    this.orthographic.updateProjectionMatrix();
  }

  update(delta: number): void {
    if (this.mode === "cinematic" && this.cinematicActive && this.cinematicCurve && this.cinematicLookCurve) {
      this.cinematicElapsed = (this.cinematicElapsed + delta) % this.cinematicDuration;
      const u = this.cinematicElapsed / this.cinematicDuration;
      const pos = this.cinematicCurve.getPointAt(u);
      const look = this.cinematicLookCurve.getPointAt(u);
      this.perspective.position.copy(pos);
      this.perspective.lookAt(look);
      return;
    }

    if (this.mode === "follow" && this.followTarget) {
      const p = new THREE.Vector3();
      this.followTarget.getWorldPosition(p);
      this.followSmooth.lerp(p, Math.min(1, delta * 4));
      const desired = this.followSmooth.clone().add(this.followOffset);
      this.perspective.position.lerp(desired, Math.min(1, delta * 3));
      this.perspective.lookAt(this.followSmooth);
      return;
    }

    if (this.transition) {
      const tr = this.transition;
      tr.t += delta / tr.duration;
      const k = Math.min(1, tr.t);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.perspective.position.lerpVectors(tr.fromPos, tr.toPos, e);
      this.controls.target.lerpVectors(tr.fromTarget, tr.toTarget, e);
      if (k >= 1) this.transition = null;
    }

    if (this.mode === "orbital" || this.mode === "aerial") {
      this.controls.update();
    }
  }

  /** Posição atual da câmera ativa (para debug/testes). */
  getActivePosition(): THREE.Vector3 {
    return this.active.position.clone();
  }

  getActiveTarget(): THREE.Vector3 {
    if (this.active === this.orthographic) {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.orthographic.quaternion);
      return this.orthographic.position.clone().addScaledVector(dir, 200);
    }
    return this.controls.target.clone();
  }

  dispose(): void {
    this.controls.dispose();
  }
}
