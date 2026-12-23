/**
 * Captura automatizada de screenshots reais da aplicação.
 *
 * Uso:
 *   npm run screenshots
 *
 * Requer o servidor de preview em execução (o script sobe um automaticamente
 * se necessário) e o Chromium do Playwright instalado.
 */
import { chromium, type Browser, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import type { LayerKey } from "../src/types/index.ts";

const OUT_DIR = resolve(process.cwd(), "public/screenshots");
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

interface Shot {
  file: string;
  camera: [number, number, number];
  target: [number, number, number];
  hour: number;
  weather?: "clear" | "rain" | "fog";
  quality?: "low" | "medium" | "high" | "ultra";
  panels?: boolean;
  select?: string | null;
  didactic?: boolean;
  debug?: boolean;
  advance?: number;
  cameraMode?: "orbital" | "aerial" | "isometric" | "cinematic";
  follow?: string;
  layers?: Partial<Record<LayerKey, boolean>>;
  settle?: number;
}

const LAYER_KEYS: LayerKey[] = [
  "ship",
  "crane",
  "containers",
  "vehicles",
  "buildings",
  "lighting",
  "signage",
  "marine",
  "decor",
];

const SHOTS: Shot[] = [
  {
    file: "01-visao-geral.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 15.5,
    panels: true,
  },
  {
    file: "02-navio.png",
    camera: [-62, 30, 128],
    target: [-6, 14, 78],
    hour: 14,
    panels: false,
  },
  {
    file: "03-guindaste.png",
    camera: [44, 42, 104],
    target: [6, 30, 52],
    hour: 15,
    panels: false,
    advance: 26,
  },
  {
    file: "04-patio.png",
    camera: [-72, 44, 8],
    target: [-58, 6, -32],
    hour: 13,
    panels: false,
  },
  {
    file: "05-veiculos.png",
    camera: [58, 22, 74],
    target: [30, 4, 44],
    hour: 15,
    panels: false,
  },
  {
    file: "06-modo-noturno.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 22,
    panels: true,
  },
  {
    file: "07-interacao.png",
    camera: [40, 34, 96],
    target: [6, 28, 52],
    hour: 16,
    panels: true,
    select: "crane",
  },
  {
    file: "08-vista-aerea.png",
    camera: [0, 210, 150],
    target: [0, 0, 20],
    hour: 14,
    panels: false,
    cameraMode: "aerial",
  },
  {
    file: "09-por-do-sol.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 17.7,
    panels: false,
  },
  {
    file: "10-modo-didatico.png",
    camera: [96, 62, 132],
    target: [-4, 14, 40],
    hour: 15,
    panels: true,
    didactic: true,
  },
  {
    file: "11-cais-detalhes.png",
    camera: [-10, 9, 38],
    target: [-70, 3, 58],
    hour: 15,
    panels: false,
    advance: 18,
  },
  {
    file: "12-mar-boias.png",
    camera: [-110, 22, 170],
    target: [-70, 2, 145],
    hour: 15.5,
    panels: false,
  },
  {
    file: "13-rebocador.png",
    camera: [150, 30, 160],
    target: [96, 4, 104],
    hour: 15,
    panels: false,
  },
  {
    file: "14-chuva.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 16,
    weather: "rain",
    panels: true,
  },
  {
    file: "15-neblina.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 7.5,
    weather: "fog",
    panels: true,
  },
  {
    file: "16-vista-isometrica.png",
    camera: [190, 190, 190],
    target: [0, 0, 20],
    hour: 15,
    panels: false,
    cameraMode: "isometric",
  },
  {
    file: "17-modo-depuracao.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 15,
    panels: true,
    debug: true,
  },
  {
    file: "18-armazem.png",
    camera: [-30, 24, -8],
    target: [-78, 8, -52],
    hour: 15,
    panels: false,
  },
  {
    file: "19-administrativo.png",
    camera: [40, 22, -20],
    target: [78, 8, -58],
    hour: 15,
    panels: false,
  },
  {
    file: "20-portaria.png",
    camera: [34, 14, -108],
    target: [0, 4, -84],
    hour: 15,
    panels: false,
  },
  {
    file: "21-alto-bloom.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 21.5,
    quality: "high",
    panels: true,
    settle: 3000,
  },
  {
    file: "22-cinematografica.png",
    camera: [150, 110, 170],
    target: [0, 10, 30],
    hour: 15.5,
    panels: false,
    cameraMode: "cinematic",
  },
  {
    file: "23-acompanhamento.png",
    camera: [40, 24, 40],
    target: [0, 4, -40],
    hour: 15,
    panels: true,
    follow: "tugboat",
  },
  {
    file: "24-camadas.png",
    camera: [118, 78, 152],
    target: [-4, 12, 34],
    hour: 15,
    panels: true,
    layers: { containers: false, vehicles: false, decor: false },
  },
  {
    file: "25-noturno-aereo.png",
    camera: [0, 210, 150],
    target: [0, 0, 20],
    hour: 21,
    panels: false,
    cameraMode: "aerial",
  },
  {
    file: "26-equipamentos.png",
    camera: [-18, 12, -14],
    target: [-46, 4, -22],
    hour: 15,
    panels: false,
  },
];

async function waitForServer(url: string, timeoutMs = 60_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // servidor ainda não subiu
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Servidor não respondeu em ${url}`);
}

async function ensureServer(): Promise<ChildProcess | null> {
  try {
    const res = await fetch(BASE_URL);
    if (res.ok) return null;
  } catch {
    // precisa subir
  }
  const child = spawn(
    "npm",
    ["run", "preview", "--", "--host", "127.0.0.1", "--port", String(PORT)],
    { stdio: "ignore", detached: false },
  );
  await waitForServer(BASE_URL);
  return child;
}

async function capture(page: Page, shot: Shot): Promise<void> {
  await page.evaluate(
    ({
      camera,
      target,
      hour,
      weather,
      quality,
      panels,
      select,
      didactic,
      debug,
      advance,
      cameraMode,
      follow,
      layers,
      layerKeys,
    }) => {
      const api = window.__PORTO__;
      api.setPanelsVisible(panels ?? true);
      api.setHour(hour);
      api.setWeather(weather ?? "clear");
      api.setQuality(quality ?? "medium");
      api.setDidactic(didactic ?? false);
      api.setDebug(debug ?? false);
      api.select(select ?? null);
      for (const key of layerKeys) {
        api.setLayer(key, layers?.[key] ?? true);
      }
      api.setCameraPose(camera, target);
      if (cameraMode && cameraMode !== "orbital") api.setCamera(cameraMode);
      if (follow) api.follow(follow);
      if (advance) api.advanceTime(advance);
    },
    {
      camera: shot.camera,
      target: shot.target,
      hour: shot.hour,
      weather: shot.weather,
      quality: shot.quality,
      panels: shot.panels,
      select: shot.select,
      didactic: shot.didactic,
      debug: shot.debug,
      advance: shot.advance,
      cameraMode: shot.cameraMode,
      follow: shot.follow,
      layers: shot.layers,
      layerKeys: LAYER_KEYS,
    },
  );
  // aguarda estabilização da câmera e da renderização
  await page.waitForTimeout(shot.settle ?? 1800);
  await page.screenshot({ path: resolve(OUT_DIR, shot.file) });
  console.log(`  ✓ ${shot.file}`);
}

async function main(): Promise<void> {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });

  const server = await ensureServer();
  const browser: Browser = await chromium.launch({
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });

    await page.goto(BASE_URL, { waitUntil: "load" });
    await page.waitForFunction(() => window.__PORTO__?.ready === true, undefined, {
      timeout: 60_000,
    });
    await page.waitForTimeout(2000);

    console.log("Capturando screenshots em public/screenshots/ …");
    const only = process.argv.slice(2);
    const shots = only.length > 0 ? SHOTS.filter((s) => only.some((o) => s.file.includes(o))) : SHOTS;
    for (const shot of shots) {
      await capture(page, shot);
    }

    if (errors.length > 0) {
      console.warn("Avisos de console durante a captura:", errors.slice(0, 5));
    }
    console.log("Concluído.");
  } finally {
    await browser.close();
    server?.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
