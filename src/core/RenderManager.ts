import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { QUALITY_PRESETS } from "../config/sceneConfig.ts";
import type { QualityLevel } from "../types/index.ts";

export interface RenderStats {
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pixelRatio: number;
  width: number;
  height: number;
}

/**
 * Configura o WebGLRenderer, sombras, pós-processamento e monitoramento.
 */
export class RenderManager {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private renderPass: RenderPass | null = null;
  private outputPass: OutputPass | null = null;
  private quality: QualityLevel = "medium";
  private bloomEnabled = false;
  private maxPixelRatio = 1.5;
  private frameTimes: number[] = [];
  private lastStats: RenderStats = {
    fps: 0,
    frameMs: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    pixelRatio: 1,
    width: 0,
    height: 0,
  };

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext("webgl2", {
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    if (!context) {
      throw new Error("WebGL 2 não está disponível neste navegador/dispositivo.");
    }
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: context as WebGL2RenderingContext,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  setQuality(quality: QualityLevel): void {
    this.quality = quality;
    const preset = QUALITY_PRESETS[quality];
    this.maxPixelRatio = preset.pixelRatio;
    this.bloomEnabled = preset.bloom;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.resize(window.innerWidth, window.innerHeight);
  }

  getQuality(): QualityLevel {
    return this.quality;
  }

  setShadows(enabled: boolean): void {
    this.renderer.shadowMap.enabled = enabled;
  }

  setBloom(enabled: boolean): void {
    this.bloomEnabled = enabled;
    if (this.bloomPass) this.bloomPass.enabled = enabled;
  }

  setMaxPixelRatio(ratio: number): void {
    this.maxPixelRatio = ratio;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio));
    this.resize(window.innerWidth, window.innerHeight);
  }

  /** Cria o composer de pós-processamento (bloom + output). */
  setupPostProcessing(scene: THREE.Scene, camera: THREE.Camera): void {
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.45,
      0.6,
      0.82,
    );
    this.bloomPass.enabled = this.bloomEnabled;
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  setCamera(camera: THREE.Camera): void {
    if (this.renderPass) this.renderPass.camera = camera;
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
  }

  render(scene: THREE.Scene, camera: THREE.Camera, deltaMs: number): void {
    if (this.composer && this.bloomEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(scene, camera);
    }
    this.updateStats(deltaMs);
  }

  private updateStats(deltaMs: number): void {
    this.frameTimes.push(deltaMs);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    const info = this.renderer.info;
    this.lastStats = {
      fps: avg > 0 ? 1000 / avg : 0,
      frameMs: avg,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      pixelRatio: this.renderer.getPixelRatio(),
      width: this.renderer.domElement.width,
      height: this.renderer.domElement.height,
    };
  }

  getStats(): RenderStats {
    return this.lastStats;
  }

  dispose(): void {
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
