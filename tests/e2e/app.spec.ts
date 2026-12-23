import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    __PORTO__: {
      ready: boolean;
      getState: () => {
        simState: string;
        speed: number;
        hour: number;
        weather: string;
        quality: string;
        cameraMode: string;
        selectedId: string | null;
        craneState: string;
        craneCycles: number;
        containerCount: number;
        shipContainers: number;
        truckCount: number;
        seed: number;
        stats: { fps: number; drawCalls: number; triangles: number };
      };
      setCamera: (mode: string) => void;
      setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
      setHour: (hour: number) => void;
      setWeather: (mode: string) => void;
      setQuality: (quality: string) => void;
      setSpeed: (speed: number) => void;
      pause: () => void;
      resume: () => void;
      select: (id: string | null) => void;
      focus: (id: string) => void;
      setDidactic: (enabled: boolean) => void;
      setDebug: (enabled: boolean) => void;
      setPanelsVisible: (visible: boolean) => void;
      setLayer: (layer: string, visible: boolean) => void;
      follow: (id: string) => void;
      setCraneEnabled: (enabled: boolean) => void;
      startCraneCycle: () => void;
      advanceTime: (seconds: number) => void;
      regenerate: () => void;
      getSceneInfo: () => { layers: Record<string, boolean>; pickables: number };
    };
  }
}

async function waitReady(page: import("@playwright/test").Page): Promise<void> {
  await page.goto("/");
  await page.waitForFunction(() => window.__PORTO__?.ready === true, undefined, { timeout: 45_000 });
  await page.waitForTimeout(1500);
}

test.describe("Porto 3D — end-to-end", () => {
  test("carrega a página, cria o canvas e inicializa a cena sem erros críticos", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });

    await waitReady(page);

    const canvas = page.locator("#scene-canvas");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(300);
    expect(box?.height ?? 0).toBeGreaterThan(200);

    const state = await page.evaluate(() => window.__PORTO__.getState());
    expect(state.simState).toBe("RUNNING");
    expect(state.containerCount).toBeGreaterThan(50);
    expect(state.shipContainers).toBeGreaterThan(50);
    expect(state.truckCount).toBeGreaterThan(0);
    expect(state.stats.drawCalls).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test("pausa, retomada e reinício funcionam", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.pause());
    expect((await page.evaluate(() => window.__PORTO__.getState())).simState).toBe("PAUSED");
    await page.evaluate(() => window.__PORTO__.resume());
    expect((await page.evaluate(() => window.__PORTO__.getState())).simState).toBe("RUNNING");
  });

  test("controle de velocidade altera a escala temporal", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.setSpeed(4));
    expect((await page.evaluate(() => window.__PORTO__.getState())).speed).toBe(4);
    await page.evaluate(() => window.__PORTO__.setSpeed(0.25));
    expect((await page.evaluate(() => window.__PORTO__.getState())).speed).toBe(0.25);
  });

  test("ciclo do guindaste avança e conclui ciclos", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.startCraneCycle());
    await page.evaluate(() => window.__PORTO__.advanceTime(60));
    const state = await page.evaluate(() => window.__PORTO__.getState());
    expect(state.craneCycles).toBeGreaterThanOrEqual(1);
  });

  test("seleção de objeto exibe o inspetor", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.select("crane"));
    await page.waitForTimeout(400);
    const inspector = page.locator(".panel-inspector");
    await expect(inspector).toContainText("GUINDASTE");
    const state = await page.evaluate(() => window.__PORTO__.getState());
    expect(state.selectedId).toBe("crane");
  });

  test("mudança de câmera altera o modo ativo", async ({ page }) => {
    await waitReady(page);
    for (const mode of ["aerial", "isometric", "cinematic", "orbital"]) {
      await page.evaluate((m) => window.__PORTO__.setCamera(m), mode);
      await page.waitForTimeout(300);
      expect((await page.evaluate(() => window.__PORTO__.getState())).cameraMode).toBe(mode);
    }
  });

  test("mudança de horário e clima atualiza o estado", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.setHour(22));
    await page.evaluate(() => window.__PORTO__.setWeather("rain"));
    const state = await page.evaluate(() => window.__PORTO__.getState());
    expect(state.hour).toBe(22);
    expect(state.weather).toBe("rain");
  });

  test("perfil gráfico pode ser alterado", async ({ page }) => {
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.setQuality("low"));
    expect((await page.evaluate(() => window.__PORTO__.getState())).quality).toBe("low");
    await page.evaluate(() => window.__PORTO__.setQuality("high"));
    expect((await page.evaluate(() => window.__PORTO__.getState())).quality).toBe("high");
  });

  test("camadas podem ser ocultadas e exibidas", async ({ page }) => {
    await waitReady(page);
    const before = await page.evaluate(() => window.__PORTO__.getSceneInfo().layers);
    expect(before.ship).toBe(true);
    await page.locator(".panel-left .toggle-row", { hasText: "Navio" }).locator(".toggle").click();
    const after = await page.evaluate(() => window.__PORTO__.getSceneInfo().layers);
    expect(after.ship).toBe(false);
  });

  test("modo didático e depuração ativam sem erros", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await waitReady(page);
    await page.evaluate(() => window.__PORTO__.setDidactic(true));
    await page.waitForTimeout(500);
    await expect(page.locator(".didactic-label").first()).toBeVisible();
    await page.evaluate(() => window.__PORTO__.setDebug(true));
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test("regenerar cenário com nova seed mantém a cena funcional", async ({ page }) => {
    await waitReady(page);
    const seedBefore = (await page.evaluate(() => window.__PORTO__.getState())).seed;
    await page.evaluate(() => window.__PORTO__.regenerate());
    await page.waitForTimeout(2500);
    const state = await page.evaluate(() => window.__PORTO__.getState());
    expect(state.seed).not.toBe(seedBefore);
    expect(state.containerCount).toBeGreaterThan(50);
  });

  test("atalhos de teclado funcionam (espaço, 2, R)", async ({ page }) => {
    await waitReady(page);
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    expect((await page.evaluate(() => window.__PORTO__.getState())).simState).toBe("PAUSED");
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    expect((await page.evaluate(() => window.__PORTO__.getState())).simState).toBe("RUNNING");
    await page.keyboard.press("2");
    await page.waitForTimeout(300);
    expect((await page.evaluate(() => window.__PORTO__.getState())).cameraMode).toBe("aerial");
    await page.keyboard.press("r");
    await page.waitForTimeout(300);
    expect((await page.evaluate(() => window.__PORTO__.getState())).cameraMode).toBe("orbital");
  });

  test("botão de ajuda abre e fecha o modal", async ({ page }) => {
    await waitReady(page);
    await page.locator(".topbar .icon-btn", { hasText: "Ajuda" }).click();
    await expect(page.locator(".modal")).toBeVisible();
    await page.keyboard.press("h");
    await expect(page.locator(".modal")).toHaveCount(0);
  });
});
