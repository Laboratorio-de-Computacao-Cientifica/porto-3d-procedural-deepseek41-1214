import * as THREE from "three";
import { WORLD } from "../config/sceneConfig.ts";
import type { TextureFactory } from "../procedural/TextureFactory.ts";
import type { WeatherMode } from "../types/index.ts";

/**
 * Efeitos atmosféricos: chuva (partículas), fumaça de chaminé, neblina e vento.
 */
export class Weather {
  readonly group = new THREE.Group();
  private rainPoints: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;
  private rainVelocities: Float32Array | null = null;
  private smokeSprites: THREE.Sprite[] = [];
  private smokeOrigins: THREE.Vector3[] = [];
  private smokeAges: number[] = [];
  private mode: WeatherMode = "clear";
  private windSpeed = 0.3;
  private time = 0;
  private particleScale = 0.7;

  constructor(
    private textures: TextureFactory,
    private scene: THREE.Scene,
  ) {
    this.group.name = "weather";
    this.buildSmoke();
  }

  private buildSmoke(): void {
    const smokeTex = this.textures.smokeSprite();
    // origens: chaminé do navio e chaminé do rebocador (posições aproximadas)
    this.smokeOrigins = [
      new THREE.Vector3(WORLD.shipX - 54, 34, WORLD.shipZ),
      new THREE.Vector3(60, 12, 96),
    ];
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.smokeSprites.push(sprite);
      this.smokeAges.push(i / 24);
      this.group.add(sprite);
    }
  }

  private buildRain(): void {
    if (this.rainPoints) return;
    const count = Math.floor(6000 * this.particleScale);
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 320;
      positions[i * 3 + 1] = Math.random() * 120;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 320;
      velocities[i * 3] = 0;
      velocities[i * 3 + 1] = -(38 + Math.random() * 22);
      velocities[i * 3 + 2] = 0;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xa8c8e0,
      size: 0.35,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.rainPoints = new THREE.Points(geometry, material);
    this.rainPoints.frustumCulled = false;
    this.rainPositions = positions;
    this.rainVelocities = velocities;
    this.scene.add(this.rainPoints);
  }

  setMode(mode: WeatherMode): void {
    this.mode = mode;
    if (mode === "rain") {
      this.buildRain();
      if (this.rainPoints) this.rainPoints.visible = true;
    } else if (this.rainPoints) {
      this.rainPoints.visible = false;
    }
  }

  getMode(): WeatherMode {
    return this.mode;
  }

  setWindSpeed(speed: number): void {
    this.windSpeed = speed;
  }

  setParticleScale(scale: number): void {
    this.particleScale = scale;
  }

  update(delta: number): void {
    this.time += delta;

    // fumaça
    for (let i = 0; i < this.smokeSprites.length; i++) {
      const sprite = this.smokeSprites[i]!;
      const origin = this.smokeOrigins[i % this.smokeOrigins.length]!;
      this.smokeAges[i] = (this.smokeAges[i]! + delta * 0.12) % 1;
      const age = this.smokeAges[i]!;
      sprite.visible = true;
      sprite.position.set(
        origin.x + age * 26 * (0.4 + this.windSpeed) + Math.sin(age * 6 + i) * 1.5,
        origin.y + age * 34,
        origin.z + age * 10 * this.windSpeed + Math.cos(age * 5 + i) * 1.5,
      );
      const scale = 3 + age * 16;
      sprite.scale.set(scale, scale, 1);
      (sprite.material as THREE.SpriteMaterial).opacity = 0.32 * (1 - age) * (1 - age);
    }

    // chuva
    if (this.mode === "rain" && this.rainPoints && this.rainPositions && this.rainVelocities) {
      const pos = this.rainPositions;
      const vel = this.rainVelocities;
      const count = pos.length / 3;
      for (let i = 0; i < count; i++) {
        const iy = i * 3 + 1;
        pos[iy] = pos[iy]! + vel[iy]! * delta;
        pos[i * 3] = pos[i * 3]! + this.windSpeed * 6 * delta;
        if (pos[iy]! < 0) {
          pos[iy] = 110 + Math.random() * 20;
          pos[i * 3] = (Math.random() - 0.5) * 320;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 320;
        }
      }
      (this.rainPoints.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  dispose(): void {
    if (this.rainPoints) {
      this.scene.remove(this.rainPoints);
      this.rainPoints.geometry.dispose();
      (this.rainPoints.material as THREE.Material).dispose();
      this.rainPoints = null;
    }
    for (const s of this.smokeSprites) {
      (s.material as THREE.Material).dispose();
    }
    this.smokeSprites = [];
  }
}
