import "./styles/main.css";
import { Application } from "./app/Application.ts";

function showFatal(title: string, message: string): void {
  const overlay = document.createElement("div");
  overlay.className = "error-overlay";
  overlay.innerHTML = `<div class="error-card"><h2>${title}</h2><p>${message}</p></div>`;
  document.body.appendChild(overlay);
}

function boot(): void {
  const canvas = document.getElementById("scene-canvas") as HTMLCanvasElement | null;
  const uiRoot = document.getElementById("ui-root");
  const bootOverlay = document.getElementById("boot-overlay");
  if (!canvas || !uiRoot || !bootOverlay) {
    showFatal("Falha na inicialização", "Elementos base da página não foram encontrados.");
    return;
  }

  // Verifica suporte a WebGL 2 antes de instanciar o renderer.
  const testCanvas = document.createElement("canvas");
  const gl = testCanvas.getContext("webgl2");
  if (!gl) {
    bootOverlay.style.display = "none";
    showFatal(
      "WebGL 2 indisponível",
      "Este navegador ou dispositivo não oferece suporte a WebGL 2. Atualize o navegador, habilite a aceleração de hardware ou utilize uma GPU compatível.",
    );
    return;
  }

  try {
    const app = new Application(canvas, uiRoot, bootOverlay);
    app.start();
    window.addEventListener("beforeunload", () => app.dispose());
  } catch (err) {
    bootOverlay.style.display = "none";
    const message = err instanceof Error ? err.message : String(err);
    showFatal(
      "Erro ao inicializar a aplicação",
      `Não foi possível construir o cenário 3D: ${message}`,
    );
    console.error(err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
