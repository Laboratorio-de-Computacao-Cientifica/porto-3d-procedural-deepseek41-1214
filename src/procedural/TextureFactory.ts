import * as THREE from "three";
import { SeededRandom } from "./SeededRandom.ts";

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D indisponível");
  return { canvas, ctx };
}

function finish(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Ruído granular aplicado por pixels — base para concreto, asfalto e metal. */
function grain(ctx: Ctx, w: number, h: number, rng: SeededRandom, amount: number, alpha = 0.06) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng.next() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i]! + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1]! + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2]! + n));
  }
  ctx.putImageData(img, 0, 0);
  void alpha;
}

function blotches(
  ctx: Ctx,
  w: number,
  h: number,
  rng: SeededRandom,
  count: number,
  color: string,
  maxR: number,
  alpha: number,
) {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const r = rng.range(maxR * 0.25, maxR);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = alpha * rng.range(0.4, 1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Fábrica de texturas procedurais geradas em Canvas.
 * Todas as texturas são criadas localmente — nenhum asset externo é baixado.
 */
export class TextureFactory {
  private cache = new Map<string, THREE.Texture>();
  private dummy: THREE.Texture | null = null;

  private cached(key: string, build: () => THREE.Texture): THREE.Texture {
    const hit = this.cache.get(key);
    if (hit) return hit;
    // Em ambiente sem DOM (testes em Node) devolve uma textura vazia:
    // a lógica pura não depende de pixels.
    if (typeof document === "undefined") {
      if (!this.dummy) this.dummy = new THREE.Texture();
      return this.dummy;
    }
    const tex = build();
    this.cache.set(key, tex);
    return tex;
  }

  /** Concreto do cais: manchas, juntas e desgaste. */
  concrete(repeatX = 8, repeatY = 8): THREE.Texture {
    return this.cached(`concrete:${repeatX}:${repeatY}`, () => {
      const size = 512;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(1337);
      ctx.fillStyle = "#9a9a94";
      ctx.fillRect(0, 0, size, size);
      blotches(ctx, size, size, rng, 90, "#7d7d78", 70, 0.35);
      blotches(ctx, size, size, rng, 60, "#b3b3ac", 55, 0.3);
      blotches(ctx, size, size, rng, 25, "#5f5f5a", 40, 0.25);
      grain(ctx, size, size, rng, 26);
      // juntas de dilatação
      ctx.strokeStyle = "rgba(60,60,58,0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
      // marcas de pneu discretas
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = "#2b2b2b";
      ctx.lineWidth = 14;
      for (let i = 0; i < 3; i++) {
        const y = rng.range(0, size);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y + rng.range(-30, 30));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Asfalto das vias internas. */
  asphalt(repeatX = 10, repeatY = 10): THREE.Texture {
    return this.cached(`asphalt:${repeatX}:${repeatY}`, () => {
      const size = 512;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(4242);
      ctx.fillStyle = "#3a3d42";
      ctx.fillRect(0, 0, size, size);
      blotches(ctx, size, size, rng, 70, "#2c2f33", 60, 0.4);
      blotches(ctx, size, size, rng, 40, "#4a4e54", 45, 0.3);
      grain(ctx, size, size, rng, 34);
      // agregado
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng.chance(0.5) ? "rgba(120,124,130,0.35)" : "rgba(30,32,36,0.4)";
        ctx.fillRect(rng.range(0, size), rng.range(0, size), rng.range(1, 3), rng.range(1, 3));
      }
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Chapa metálica corrugada (telhados, paredes de armazém). */
  corrugatedMetal(repeatX = 6, repeatY = 6, base = "#8d949c"): THREE.Texture {
    return this.cached(`corrugated:${repeatX}:${repeatY}:${base}`, () => {
      const size = 256;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(777);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);
      const ribs = 16;
      const step = size / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * step;
        const g = ctx.createLinearGradient(x, 0, x + step, 0);
        g.addColorStop(0, "rgba(0,0,0,0.28)");
        g.addColorStop(0.35, "rgba(255,255,255,0.16)");
        g.addColorStop(0.7, "rgba(255,255,255,0.05)");
        g.addColorStop(1, "rgba(0,0,0,0.3)");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, step, size);
      }
      blotches(ctx, size, size, rng, 18, "#6b4a2a", 30, 0.18);
      grain(ctx, size, size, rng, 14);
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Lateral de contêiner: nervuras verticais + moldura. */
  containerSide(repeatX = 1, repeatY = 1): THREE.Texture {
    return this.cached(`containerSide:${repeatX}:${repeatY}`, () => {
      const w = 512;
      const h = 256;
      const { canvas, ctx } = makeCanvas(w, h);
      const rng = new SeededRandom(909);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      // nervuras verticais
      const ribs = 26;
      const step = w / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * step;
        const g = ctx.createLinearGradient(x, 0, x + step, 0);
        g.addColorStop(0, "rgba(0,0,0,0.22)");
        g.addColorStop(0.3, "rgba(255,255,255,0.0)");
        g.addColorStop(0.55, "rgba(255,255,255,0.22)");
        g.addColorStop(0.8, "rgba(0,0,0,0.12)");
        g.addColorStop(1, "rgba(0,0,0,0.26)");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, step, h);
      }
      // moldura superior/inferior
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(0, 0, w, 10);
      ctx.fillRect(0, h - 12, w, 12);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(0, 10, w, 4);
      // desgaste
      blotches(ctx, w, h, rng, 22, "#5a3a1e", 34, 0.16);
      blotches(ctx, w, h, rng, 12, "#2a2a2a", 26, 0.12);
      grain(ctx, w, h, rng, 12);
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Portas traseiras de contêiner com barras de travamento. */
  containerDoors(): THREE.Texture {
    return this.cached("containerDoors", () => {
      const w = 256;
      const h = 256;
      const { canvas, ctx } = makeCanvas(w, h);
      const rng = new SeededRandom(313);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      // duas folhas
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.beginPath();
      ctx.moveTo(w / 2, 4);
      ctx.lineTo(w / 2, h - 4);
      ctx.stroke();
      // barras de travamento
      ctx.strokeStyle = "rgba(40,40,40,0.75)";
      ctx.lineWidth = 6;
      for (const x of [w * 0.28, w * 0.72]) {
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, h - 12);
        ctx.stroke();
      }
      // dobradiças
      ctx.fillStyle = "rgba(30,30,30,0.8)";
      for (const y of [h * 0.18, h * 0.5, h * 0.82]) {
        ctx.fillRect(6, y, 14, 10);
        ctx.fillRect(w - 20, y, 14, 10);
      }
      // etiqueta
      ctx.fillStyle = "rgba(240,240,235,0.85)";
      ctx.fillRect(w * 0.56, h * 0.12, 46, 26);
      ctx.fillStyle = "rgba(20,20,20,0.8)";
      ctx.font = "bold 11px monospace";
      ctx.fillText("PRTU", w * 0.575, h * 0.12 + 12);
      ctx.fillText("0042", w * 0.575, h * 0.12 + 23);
      blotches(ctx, w, h, rng, 16, "#5a3a1e", 26, 0.18);
      grain(ctx, w, h, rng, 12);
      return finish(canvas, 1, 1);
    });
  }

  /** Textura de ferrugem/desgaste para sobreposição. */
  rust(repeatX = 2, repeatY = 2): THREE.Texture {
    return this.cached(`rust:${repeatX}:${repeatY}`, () => {
      const size = 256;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(5150);
      ctx.fillStyle = "#6b4a2a";
      ctx.fillRect(0, 0, size, size);
      blotches(ctx, size, size, rng, 60, "#8a5a2c", 40, 0.5);
      blotches(ctx, size, size, rng, 40, "#3f2a18", 30, 0.5);
      blotches(ctx, size, size, rng, 20, "#a06a30", 22, 0.4);
      grain(ctx, size, size, rng, 30);
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Faixa zebrada amarela/preta para sinalização de segurança. */
  hazardStripes(repeatX = 4, repeatY = 1): THREE.Texture {
    return this.cached(`hazard:${repeatX}:${repeatY}`, () => {
      const w = 128;
      const h = 64;
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.fillStyle = "#e8b21c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#1b1b1b";
      const stripe = 16;
      for (let x = -h; x < w + h; x += stripe * 2) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + stripe, h);
        ctx.lineTo(x + stripe + h, 0);
        ctx.lineTo(x + h, 0);
        ctx.closePath();
        ctx.fill();
      }
      return finish(canvas, repeatX, repeatY);
    });
  }

  /** Janelas de edifício (grade) — usada em prédios e superestrutura. */
  windows(cols = 6, rows = 4, lit = false): THREE.Texture {
    return this.cached(`windows:${cols}:${rows}:${lit}`, () => {
      const w = 256;
      const h = 256;
      const { canvas, ctx } = makeCanvas(w, h);
      const rng = new SeededRandom(2024);
      ctx.fillStyle = "#2b3138";
      ctx.fillRect(0, 0, w, h);
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw + cw * 0.16;
          const y = r * ch + ch * 0.18;
          const ww = cw * 0.68;
          const wh = ch * 0.6;
          if (lit) {
            const warm = rng.chance(0.75);
            ctx.fillStyle = warm ? "#ffd98a" : "#cfe6ff";
          } else {
            ctx.fillStyle = rng.chance(0.5) ? "#4a5a68" : "#3d4a56";
          }
          ctx.fillRect(x, y, ww, wh);
          ctx.strokeStyle = "rgba(20,24,28,0.8)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, ww, wh);
          ctx.beginPath();
          ctx.moveTo(x + ww / 2, y);
          ctx.lineTo(x + ww / 2, y + wh);
          ctx.stroke();
        }
      }
      return finish(canvas, 1, 1);
    });
  }

  /** Placa de identificação com texto. */
  sign(text: string, bg = "#12324a", fg = "#e8f4ff", w = 512, h = 128): THREE.Texture {
    return this.cached(`sign:${text}:${bg}:${fg}:${w}:${h}`, () => {
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = fg;
      ctx.lineWidth = Math.max(3, h * 0.05);
      ctx.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
      ctx.fillStyle = fg;
      ctx.font = `bold ${Math.floor(h * 0.42)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, w / 2, h / 2 + h * 0.02);
      const tex = finish(canvas, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Marcação de piso: seta direcional. */
  arrowMarking(): THREE.Texture {
    return this.cached("arrowMarking", () => {
      const size = 128;
      const { canvas, ctx } = makeCanvas(size, size);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = "#e8e8e0";
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.1);
      ctx.lineTo(size * 0.85, size * 0.55);
      ctx.lineTo(size * 0.62, size * 0.55);
      ctx.lineTo(size * 0.62, size * 0.9);
      ctx.lineTo(size * 0.38, size * 0.9);
      ctx.lineTo(size * 0.38, size * 0.55);
      ctx.lineTo(size * 0.15, size * 0.55);
      ctx.closePath();
      ctx.fill();
      const tex = finish(canvas, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Faixa de pedestres. */
  crosswalk(): THREE.Texture {
    return this.cached("crosswalk", () => {
      const w = 256;
      const h = 128;
      const { canvas, ctx } = makeCanvas(w, h);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#e6e6de";
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(i * (w / 8) + 6, 8, w / 8 - 12, h - 16);
      }
      const tex = finish(canvas, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Textura de água normal-ish (usada como mapa de ondulação). */
  waterNormal(): THREE.Texture {
    return this.cached("waterNormal", () => {
      const size = 256;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(8080);
      ctx.fillStyle = "#8080ff";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 400; i++) {
        const x = rng.range(0, size);
        const y = rng.range(0, size);
        const r = rng.range(4, 22);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(160,160,255,0.5)");
        g.addColorStop(1, "rgba(128,128,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = finish(canvas, 1, 1);
      tex.colorSpace = THREE.NoColorSpace;
      return tex;
    });
  }

  /** Textura de fumaça (sprite radial). */
  smokeSprite(): THREE.Texture {
    return this.cached("smokeSprite", () => {
      const size = 128;
      const { canvas, ctx } = makeCanvas(size, size);
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, "rgba(255,255,255,0.85)");
      g.addColorStop(0.45, "rgba(230,230,230,0.35)");
      g.addColorStop(1, "rgba(200,200,200,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      const tex = finish(canvas, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  /** Textura de nuvem estilizada. */
  cloudSprite(): THREE.Texture {
    return this.cached("cloudSprite", () => {
      const size = 256;
      const { canvas, ctx } = makeCanvas(size, size);
      const rng = new SeededRandom(606);
      for (let i = 0; i < 26; i++) {
        const x = rng.range(size * 0.2, size * 0.8);
        const y = rng.range(size * 0.3, size * 0.7);
        const r = rng.range(size * 0.08, size * 0.22);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = finish(canvas, 1, 1);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  dispose() {
    for (const tex of this.cache.values()) tex.dispose();
    this.cache.clear();
  }
}
