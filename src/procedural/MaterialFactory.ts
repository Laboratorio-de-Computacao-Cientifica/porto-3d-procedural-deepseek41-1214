import * as THREE from "three";
import { TextureFactory } from "./TextureFactory.ts";

/**
 * Fábrica de materiais reutilizáveis.
 * Materiais são compartilhados entre objetos para reduzir draw calls e memória.
 */
export class MaterialFactory {
  readonly textures: TextureFactory;
  private cache = new Map<string, THREE.Material>();

  constructor(textures: TextureFactory) {
    this.textures = textures;
  }

  private cached<T extends THREE.Material>(key: string, build: () => T): T {
    const hit = this.cache.get(key);
    if (hit) return hit as T;
    const mat = build();
    this.cache.set(key, mat);
    return mat;
  }

  /** Aço pintado (cor configurável). */
  paintedSteel(color: number, roughness = 0.38, metalness = 0.65): THREE.MeshStandardMaterial {
    return this.cached(`paintedSteel:${color}:${roughness}:${metalness}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness, roughness }),
    );
  }

  /** Aço galvanizado claro. */
  galvanized(): THREE.MeshStandardMaterial {
    return this.cached("galvanized", () =>
      new THREE.MeshStandardMaterial({
        color: 0xb8c0c8,
        metalness: 0.85,
        roughness: 0.32,
      }),
    );
  }

  /** Aço escuro estrutural. */
  darkSteel(): THREE.MeshStandardMaterial {
    return this.cached("darkSteel", () =>
      new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.8, roughness: 0.45 }),
    );
  }

  /** Metal oxidado. */
  rustedMetal(): THREE.MeshStandardMaterial {
    return this.cached("rustedMetal", () =>
      new THREE.MeshStandardMaterial({
        color: 0x8a5a34,
        metalness: 0.45,
        roughness: 0.85,
        map: this.textures.rust(2, 2),
      }),
    );
  }

  /** Concreto do cais. */
  concrete(repeatX = 8, repeatY = 8): THREE.MeshStandardMaterial {
    return this.cached(`concrete:${repeatX}:${repeatY}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xc8c8c0,
        metalness: 0.02,
        roughness: 0.92,
        map: this.textures.concrete(repeatX, repeatY),
      }),
    );
  }

  /** Asfalto. */
  asphalt(repeatX = 10, repeatY = 10): THREE.MeshStandardMaterial {
    return this.cached(`asphalt:${repeatX}:${repeatY}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xb4b8be,
        metalness: 0.05,
        roughness: 0.95,
        map: this.textures.asphalt(repeatX, repeatY),
      }),
    );
  }

  /** Borracha (pneus, defensas). */
  rubber(): THREE.MeshStandardMaterial {
    return this.cached("rubber", () =>
      new THREE.MeshStandardMaterial({ color: 0x1c1e20, metalness: 0.05, roughness: 0.95 }),
    );
  }

  /** Vidro (janelas, cabines). */
  glass(opacity = 0.55): THREE.MeshPhysicalMaterial {
    return this.cached(`glass:${opacity}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x9fd0e8,
        metalness: 0.1,
        roughness: 0.08,
        transparent: true,
        opacity,
        transmission: 0.35,
        side: THREE.DoubleSide,
      }),
    );
  }

  /** Vidro emissivo para janelas iluminadas à noite. */
  litWindow(): THREE.MeshStandardMaterial {
    return this.cached("litWindow", () =>
      new THREE.MeshStandardMaterial({
        color: 0xffe2a8,
        emissive: 0xffc46a,
        emissiveIntensity: 1.4,
        roughness: 0.4,
        metalness: 0.1,
      }),
    );
  }

  /** Superfície emissiva (luminárias, luzes de navegação). */
  emissive(color: number, intensity = 2): THREE.MeshStandardMaterial {
    return this.cached(`emissive:${color}:${intensity}`, () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: intensity,
        roughness: 0.4,
        metalness: 0.1,
      }),
    );
  }

  /** Plástico colorido. */
  plastic(color: number): THREE.MeshStandardMaterial {
    return this.cached(`plastic:${color}`, () =>
      new THREE.MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.6 }),
    );
  }

  /** Madeira (paletes, caixas). */
  wood(): THREE.MeshStandardMaterial {
    return this.cached("wood", () =>
      new THREE.MeshStandardMaterial({ color: 0x9a7448, metalness: 0.0, roughness: 0.9 }),
    );
  }

  /** Telha corrugada. */
  corrugated(base = "#8d949c", repeatX = 6, repeatY = 6): THREE.MeshStandardMaterial {
    return this.cached(`corrugated:${base}:${repeatX}:${repeatY}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.55,
        roughness: 0.55,
        map: this.textures.corrugatedMetal(repeatX, repeatY, base),
      }),
    );
  }

  /** Lateral de contêiner (cor aplicada por tint). */
  containerSide(color: number): THREE.MeshStandardMaterial {
    return this.cached(`containerSide:${color}`, () =>
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.35,
        roughness: 0.62,
        map: this.textures.containerSide(1, 1),
      }),
    );
  }

  /** Portas de contêiner. */
  containerDoors(color: number): THREE.MeshStandardMaterial {
    return this.cached(`containerDoors:${color}`, () =>
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.35,
        roughness: 0.62,
        map: this.textures.containerDoors(),
      }),
    );
  }

  /** Faixa zebrada. */
  hazard(): THREE.MeshStandardMaterial {
    return this.cached("hazard", () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.2,
        roughness: 0.7,
        map: this.textures.hazardStripes(4, 1),
      }),
    );
  }

  /** Janelas de edifício (não iluminadas). */
  buildingWindows(cols = 6, rows = 4): THREE.MeshStandardMaterial {
    return this.cached(`buildingWindows:${cols}:${rows}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.2,
        roughness: 0.5,
        map: this.textures.windows(cols, rows, false),
      }),
    );
  }

  /** Janelas de edifício iluminadas. */
  buildingWindowsLit(cols = 6, rows = 4): THREE.MeshStandardMaterial {
    return this.cached(`buildingWindowsLit:${cols}:${rows}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.1,
        roughness: 0.5,
        map: this.textures.windows(cols, rows, true),
        emissive: 0xffd08a,
        emissiveIntensity: 0.9,
        emissiveMap: this.textures.windows(cols, rows, true),
      }),
    );
  }

  /** Placa com texto. */
  sign(text: string, bg?: string, fg?: string): THREE.MeshStandardMaterial {
    return this.cached(`sign:${text}:${bg}:${fg}`, () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.1,
        roughness: 0.6,
        map: this.textures.sign(text, bg, fg),
      }),
    );
  }

  /** Marcação de piso (seta). */
  arrowMarking(): THREE.MeshStandardMaterial {
    return this.cached("arrowMarking", () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.0,
        roughness: 0.85,
        map: this.textures.arrowMarking(),
        transparent: true,
        depthWrite: false,
      }),
    );
  }

  /** Faixa de pedestres. */
  crosswalk(): THREE.MeshStandardMaterial {
    return this.cached("crosswalk", () =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.0,
        roughness: 0.85,
        map: this.textures.crosswalk(),
        transparent: true,
        depthWrite: false,
      }),
    );
  }

  /** Material de destaque (seleção). */
  highlight(): THREE.MeshBasicMaterial {
    return this.cached("highlight", () =>
      new THREE.MeshBasicMaterial({
        color: 0x4fd8ff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
  }

  dispose() {
    for (const mat of this.cache.values()) mat.dispose();
    this.cache.clear();
  }
}
