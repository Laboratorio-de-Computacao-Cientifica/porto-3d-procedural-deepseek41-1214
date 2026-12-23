import type { CameraMode, LayerId, LayerKey, QualityLevel, WeatherMode } from "../types/index.ts";

export interface ControlPanelCallbacks {
  onCamera: (mode: CameraMode) => void;
  onPlayPause: () => void;
  onReset: () => void;
  onSpeed: (speed: number) => void;
  onHour: (hour: number) => void;
  onAutoCycle: (enabled: boolean) => void;
  onCycleSpeed: (speed: number) => void;
  onWeather: (mode: WeatherMode) => void;
  onQuality: (quality: QualityLevel) => void;
  onLayer: (layer: LayerKey, visible: boolean) => void;
  onToggleVehicles: (enabled: boolean) => void;
  onToggleCrane: (enabled: boolean) => void;
  onToggleWater: (enabled: boolean) => void;
  onToggleShadows: (enabled: boolean) => void;
  onToggleBloom: (enabled: boolean) => void;
  onRegenerate: () => void;
  onToggleDidactic: (enabled: boolean) => void;
  onToggleDebug: (enabled: boolean) => void;
  onToggleFog: (enabled: boolean) => void;
  onFogDensity: (density: number) => void;
  onFullscreen: () => void;
  onHelp: () => void;
  onTogglePerf: () => void;
}

export interface ControlPanelState {
  cameraMode: CameraMode;
  running: boolean;
  speed: number;
  hour: number;
  autoCycle: boolean;
  cycleSpeed: number;
  weather: WeatherMode;
  quality: QualityLevel;
  layers: LayerId;
  vehiclesEnabled: boolean;
  craneEnabled: boolean;
  waterEnabled: boolean;
  shadowsEnabled: boolean;
  bloomEnabled: boolean;
  didacticEnabled: boolean;
  debugEnabled: boolean;
  fogEnabled: boolean;
  fogDensity: number;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Painéis de interface: barra superior, câmeras, camadas, controles da
 * simulação, inspetor de objetos, monitor de desempenho e ajuda.
 */
export class ControlPanel {
  private root: HTMLElement;
  private state: ControlPanelState;
  private cb: ControlPanelCallbacks;

  private statusDot!: HTMLElement;
  private statusText!: HTMLElement;
  private fpsText!: HTMLElement;
  private playBtn!: HTMLButtonElement;
  private hourSlider!: HTMLInputElement;
  private hourVal!: HTMLElement;
  private speedButtons = new Map<number, HTMLButtonElement>();
  private cameraButtons = new Map<CameraMode, HTMLButtonElement>();
  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private qualityButtons = new Map<QualityLevel, HTMLButtonElement>();
  private layerToggles = new Map<LayerKey, HTMLElement>();
  private toggleEls = new Map<string, HTMLElement>();
  private inspectorBody!: HTMLElement;
  private perfBody!: HTMLElement;
  private perfPanel!: HTMLElement;
  private helpModal: HTMLElement | null = null;
  private toastEl!: HTMLElement;
  private labelLayer!: HTMLElement;
  private fogSlider!: HTMLInputElement;
  private fogVal!: HTMLElement;
  private cycleSpeedSlider!: HTMLInputElement;
  private cycleSpeedVal!: HTMLElement;

  constructor(root: HTMLElement, state: ControlPanelState, callbacks: ControlPanelCallbacks) {
    this.root = root;
    this.state = state;
    this.cb = callbacks;
    this.build();
  }

  private build(): void {
    this.root.innerHTML = "";
    this.buildTopbar();
    this.buildLeftPanel();
    this.buildRightPanel();
    this.buildInspector();
    this.buildPerfPanel();
    this.labelLayer = el("div", "label-layer");
    this.root.appendChild(this.labelLayer);
    this.toastEl = el("div", "toast");
    this.root.appendChild(this.toastEl);
  }

  // ------------------------------------------------------------ topbar

  private buildTopbar(): void {
    const bar = el("div", "topbar");
    const brand = el("div", "brand");
    brand.innerHTML = `PORTO 3D <small>Simulação Portuária Procedural</small>`;
    bar.appendChild(brand);
    bar.appendChild(el("div", "topbar-spacer"));

    const pill = el("div", "status-pill");
    this.statusDot = el("span", "status-dot");
    this.statusText = el("span", undefined, "INICIANDO");
    pill.appendChild(this.statusDot);
    pill.appendChild(this.statusText);
    bar.appendChild(pill);

    const fpsPill = el("div", "status-pill");
    this.fpsText = el("span", undefined, "FPS --");
    fpsPill.appendChild(this.fpsText);
    bar.appendChild(fpsPill);

    const perfBtn = el("button", "icon-btn", "Desempenho");
    perfBtn.addEventListener("click", () => this.cb.onTogglePerf());
    bar.appendChild(perfBtn);

    const fsBtn = el("button", "icon-btn", "Tela cheia");
    fsBtn.addEventListener("click", () => this.cb.onFullscreen());
    bar.appendChild(fsBtn);

    const helpBtn = el("button", "icon-btn", "Ajuda");
    helpBtn.addEventListener("click", () => this.cb.onHelp());
    bar.appendChild(helpBtn);

    this.root.appendChild(bar);
  }

  // ------------------------------------------------------------ left

  private buildLeftPanel(): void {
    const panel = el("div", "panel panel-left");
    const header = el("div", "panel-header");
    header.innerHTML = `<span>Câmeras e camadas</span><span class="chev">▾</span>`;
    header.addEventListener("click", () => panel.classList.toggle("collapsed"));
    panel.appendChild(header);

    const body = el("div", "panel-body");

    body.appendChild(el("div", "section-label", "Câmeras"));
    const camGrid = el("div", "btn-grid");
    const cameras: Array<[CameraMode, string]> = [
      ["orbital", "Orbital"],
      ["aerial", "Aérea"],
      ["isometric", "Isométrica"],
      ["cinematic", "Cinematográfica"],
    ];
    for (const [mode, label] of cameras) {
      const btn = el("button", "btn", label);
      btn.addEventListener("click", () => this.cb.onCamera(mode));
      camGrid.appendChild(btn);
      this.cameraButtons.set(mode, btn);
    }
    body.appendChild(camGrid);

    body.appendChild(el("div", "section-label", "Camadas"));
    const layers: Array<[LayerKey, string]> = [
      ["ship", "Navio"],
      ["crane", "Guindaste"],
      ["containers", "Contêineres"],
      ["vehicles", "Veículos"],
      ["buildings", "Edificações"],
      ["lighting", "Iluminação"],
      ["signage", "Sinalização"],
      ["marine", "Elementos marítimos"],
      ["decor", "Decorativos"],
    ];
    for (const [key, label] of layers) {
      const row = el("div", "toggle-row");
      row.appendChild(el("span", undefined, label));
      const toggle = el("div", "toggle on");
      toggle.addEventListener("click", () => {
        const on = !toggle.classList.contains("on");
        toggle.classList.toggle("on", on);
        this.cb.onLayer(key, on);
      });
      row.appendChild(toggle);
      body.appendChild(row);
      this.layerToggles.set(key, toggle);
    }

    panel.appendChild(body);
    this.root.appendChild(panel);
  }

  // ------------------------------------------------------------ right

  private buildRightPanel(): void {
    const panel = el("div", "panel panel-right");
    const header = el("div", "panel-header");
    header.innerHTML = `<span>Controles da simulação</span><span class="chev">▾</span>`;
    header.addEventListener("click", () => panel.classList.toggle("collapsed"));
    panel.appendChild(header);

    const body = el("div", "panel-body");

    // play / pause / reset
    const row = el("div", "btn-row");
    this.playBtn = el("button", "btn primary", "Pausar");
    this.playBtn.addEventListener("click", () => this.cb.onPlayPause());
    row.appendChild(this.playBtn);
    const resetBtn = el("button", "btn", "Reiniciar");
    resetBtn.addEventListener("click", () => this.cb.onReset());
    row.appendChild(resetBtn);
    body.appendChild(row);

    // velocidade
    body.appendChild(el("div", "section-label", "Velocidade da simulação"));
    const speedGrid = el("div", "btn-grid");
    for (const speed of [0.25, 0.5, 1, 2, 4]) {
      const btn = el("button", "btn", `${speed}x`);
      btn.addEventListener("click", () => this.cb.onSpeed(speed));
      speedGrid.appendChild(btn);
      this.speedButtons.set(speed, btn);
    }
    body.appendChild(speedGrid);

    // horário
    body.appendChild(el("div", "section-label", "Horário"));
    const hourRow = el("div", "slider-row");
    hourRow.appendChild(el("label", undefined, "Hora"));
    this.hourSlider = el("input");
    this.hourSlider.type = "range";
    this.hourSlider.min = "0";
    this.hourSlider.max = "23.99";
    this.hourSlider.step = "0.05";
    this.hourSlider.value = String(this.state.hour);
    this.hourSlider.addEventListener("input", () => {
      const h = parseFloat(this.hourSlider.value);
      this.cb.onHour(h);
    });
    hourRow.appendChild(this.hourSlider);
    this.hourVal = el("span", "val", this.formatHour(this.state.hour));
    hourRow.appendChild(this.hourVal);
    body.appendChild(hourRow);

    const cycleRow = el("div", "toggle-row");
    cycleRow.appendChild(el("span", undefined, "Ciclo automático"));
    const cycleToggle = el("div", "toggle");
    cycleToggle.addEventListener("click", () => {
      const on = !cycleToggle.classList.contains("on");
      cycleToggle.classList.toggle("on", on);
      this.cb.onAutoCycle(on);
    });
    cycleRow.appendChild(cycleToggle);
    body.appendChild(cycleRow);
    this.toggleEls.set("autoCycle", cycleToggle);

    const cycleSpeedRow = el("div", "slider-row");
    cycleSpeedRow.appendChild(el("label", undefined, "Ciclo"));
    this.cycleSpeedSlider = el("input");
    this.cycleSpeedSlider.type = "range";
    this.cycleSpeedSlider.min = "0.25";
    this.cycleSpeedSlider.max = "8";
    this.cycleSpeedSlider.step = "0.25";
    this.cycleSpeedSlider.value = String(this.state.cycleSpeed);
    this.cycleSpeedSlider.addEventListener("input", () => {
      const v = parseFloat(this.cycleSpeedSlider.value);
      this.cycleSpeedVal.textContent = `${v.toFixed(2)}x`;
      this.cb.onCycleSpeed(v);
    });
    cycleSpeedRow.appendChild(this.cycleSpeedSlider);
    this.cycleSpeedVal = el("span", "val", `${this.state.cycleSpeed.toFixed(2)}x`);
    cycleSpeedRow.appendChild(this.cycleSpeedVal);
    body.appendChild(cycleSpeedRow);

    // clima
    body.appendChild(el("div", "section-label", "Clima"));
    const weatherGrid = el("div", "btn-grid");
    const weathers: Array<[WeatherMode, string]> = [
      ["clear", "Limpo"],
      ["rain", "Chuva"],
      ["fog", "Neblina"],
    ];
    for (const [mode, label] of weathers) {
      const btn = el("button", "btn", label);
      btn.addEventListener("click", () => this.cb.onWeather(mode));
      weatherGrid.appendChild(btn);
      this.weatherButtons.set(mode, btn);
    }
    body.appendChild(weatherGrid);

    const fogRow = el("div", "toggle-row");
    fogRow.appendChild(el("span", undefined, "Neblina atmosférica"));
    const fogToggle = el("div", "toggle on");
    fogToggle.addEventListener("click", () => {
      const on = !fogToggle.classList.contains("on");
      fogToggle.classList.toggle("on", on);
      this.cb.onToggleFog(on);
    });
    fogRow.appendChild(fogToggle);
    body.appendChild(fogRow);
    this.toggleEls.set("fog", fogToggle);

    const fogDensityRow = el("div", "slider-row");
    fogDensityRow.appendChild(el("label", undefined, "Densidade"));
    this.fogSlider = el("input");
    this.fogSlider.type = "range";
    this.fogSlider.min = "0.0005";
    this.fogSlider.max = "0.006";
    this.fogSlider.step = "0.0001";
    this.fogSlider.value = String(this.state.fogDensity);
    this.fogSlider.addEventListener("input", () => {
      const v = parseFloat(this.fogSlider.value);
      this.fogVal.textContent = v.toFixed(4);
      this.cb.onFogDensity(v);
    });
    fogDensityRow.appendChild(this.fogSlider);
    this.fogVal = el("span", "val", this.state.fogDensity.toFixed(4));
    fogDensityRow.appendChild(this.fogVal);
    body.appendChild(fogDensityRow);

    // qualidade
    body.appendChild(el("div", "section-label", "Qualidade gráfica"));
    const qualityGrid = el("div", "btn-grid");
    const qualities: Array<[QualityLevel, string]> = [
      ["low", "Baixo"],
      ["medium", "Médio"],
      ["high", "Alto"],
      ["ultra", "Ultra"],
    ];
    for (const [q, label] of qualities) {
      const btn = el("button", "btn", label);
      btn.addEventListener("click", () => this.cb.onQuality(q));
      qualityGrid.appendChild(btn);
      this.qualityButtons.set(q, btn);
    }
    body.appendChild(qualityGrid);

    // toggles de operação
    body.appendChild(el("div", "section-label", "Operação"));
    const opToggles: Array<[string, string, boolean, (v: boolean) => void]> = [
      ["vehicles", "Veículos", this.state.vehiclesEnabled, this.cb.onToggleVehicles],
      ["crane", "Guindaste", this.state.craneEnabled, this.cb.onToggleCrane],
      ["water", "Água animada", this.state.waterEnabled, this.cb.onToggleWater],
      ["shadows", "Sombras", this.state.shadowsEnabled, this.cb.onToggleShadows],
      ["bloom", "Pós-processamento", this.state.bloomEnabled, this.cb.onToggleBloom],
      ["didactic", "Modo didático", this.state.didacticEnabled, this.cb.onToggleDidactic],
      ["debug", "Depuração", this.state.debugEnabled, this.cb.onToggleDebug],
    ];
    for (const [key, label, initial, handler] of opToggles) {
      const row = el("div", "toggle-row");
      row.appendChild(el("span", undefined, label));
      const toggle = el("div", `toggle${initial ? " on" : ""}`);
      toggle.addEventListener("click", () => {
        const on = !toggle.classList.contains("on");
        toggle.classList.toggle("on", on);
        handler(on);
      });
      row.appendChild(toggle);
      body.appendChild(row);
      this.toggleEls.set(key, toggle);
    }

    // regenerar
    const regenBtn = el("button", "btn full danger", "Regenerar cenário (nova seed)");
    regenBtn.style.marginTop = "10px";
    regenBtn.addEventListener("click", () => this.cb.onRegenerate());
    body.appendChild(regenBtn);

    panel.appendChild(body);
    this.root.appendChild(panel);
  }

  // ------------------------------------------------------------ inspector

  private buildInspector(): void {
    const panel = el("div", "panel panel-inspector");
    const header = el("div", "panel-header");
    header.innerHTML = `<span>Inspetor de objeto</span><span class="chev">▾</span>`;
    header.addEventListener("click", () => panel.classList.toggle("collapsed"));
    panel.appendChild(header);
    this.inspectorBody = el("div", "panel-body");
    this.inspectorBody.innerHTML = `<div class="inspector-empty">Clique em um objeto da cena para inspecionar.<br/>Duplo clique centraliza a câmera.</div>`;
    panel.appendChild(this.inspectorBody);
    this.root.appendChild(panel);
  }

  // ------------------------------------------------------------ perf

  private buildPerfPanel(): void {
    const panel = el("div", "panel panel-perf");
    this.perfPanel = panel;
    const header = el("div", "panel-header");
    header.innerHTML = `<span>Monitor de desempenho</span><span class="chev">▾</span>`;
    header.addEventListener("click", () => panel.classList.toggle("collapsed"));
    panel.appendChild(header);
    this.perfBody = el("div", "panel-body");
    panel.appendChild(this.perfBody);
    this.root.appendChild(panel);
  }

  // ------------------------------------------------------------ updates

  private formatHour(h: number): string {
    const hh = Math.floor(h) % 24;
    const mm = Math.floor((h - Math.floor(h)) * 60);
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  setSimState(state: string): void {
    this.statusText.textContent = state;
    this.statusDot.className = "status-dot";
    if (state === "PAUSED") this.statusDot.classList.add("paused");
    else if (state === "STOPPED") this.statusDot.classList.add("stopped");
    this.playBtn.textContent = state === "RUNNING" ? "Pausar" : "Iniciar";
  }

  setFps(fps: number): void {
    this.fpsText.textContent = `FPS ${fps.toFixed(0)}`;
  }

  setCameraMode(mode: CameraMode): void {
    for (const [m, btn] of this.cameraButtons) btn.classList.toggle("active", m === mode);
  }

  setSpeed(speed: number): void {
    for (const [s, btn] of this.speedButtons) btn.classList.toggle("active", s === speed);
  }

  setHour(hour: number): void {
    this.hourSlider.value = String(hour);
    this.hourVal.textContent = this.formatHour(hour);
  }

  setWeather(mode: WeatherMode): void {
    for (const [m, btn] of this.weatherButtons) btn.classList.toggle("active", m === mode);
  }

  setQuality(quality: QualityLevel): void {
    for (const [q, btn] of this.qualityButtons) btn.classList.toggle("active", q === quality);
  }

  setToggle(key: string, on: boolean): void {
    this.toggleEls.get(key)?.classList.toggle("on", on);
  }

  setLayer(key: LayerKey, visible: boolean): void {
    this.layerToggles.get(key)?.classList.toggle("on", visible);
  }

  setPerfVisible(visible: boolean): void {
    this.perfPanel.style.display = visible ? "" : "none";
  }

  updatePerf(stats: {
    fps: number;
    frameMs: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    pixelRatio: number;
    width: number;
    height: number;
    quality: string;
    entities: number;
  }): void {
    const cells: Array<[string, string]> = [
      ["FPS", stats.fps.toFixed(0)],
      ["Frame", `${stats.frameMs.toFixed(1)} ms`],
      ["Draw calls", String(stats.drawCalls)],
      ["Triângulos", stats.triangles.toLocaleString("pt-BR")],
      ["Geometrias", String(stats.geometries)],
      ["Texturas", String(stats.textures)],
      ["Perfil", stats.quality],
      ["Resolução", `${stats.width}×${stats.height}`],
      ["Pixel ratio", stats.pixelRatio.toFixed(2)],
      ["Entidades", String(stats.entities)],
    ];
    this.perfBody.innerHTML = "";
    const grid = el("div", "perf-grid");
    for (const [k, v] of cells) {
      const cell = el("div", "perf-cell");
      cell.appendChild(el("div", "k", k));
      cell.appendChild(el("div", "v", v));
      grid.appendChild(cell);
    }
    this.perfBody.appendChild(grid);
  }

  /** Renderiza o inspetor para uma entidade selecionada. */
  showInspector(
    info: {
      name: string;
      type: string;
      facts: Array<{ label: string; value: string }>;
      actions: Array<{ id: string; label: string; kind?: "primary" | "danger" }>;
    } | null,
    onAction?: (actionId: string) => void,
  ): void {
    this.inspectorBody.innerHTML = "";
    if (!info) {
      this.inspectorBody.innerHTML = `<div class="inspector-empty">Clique em um objeto da cena para inspecionar.<br/>Duplo clique centraliza a câmera.</div>`;
      return;
    }
    this.inspectorBody.appendChild(el("div", "inspector-title", info.name));
    this.inspectorBody.appendChild(el("div", "inspector-type", info.type));
    for (const fact of info.facts) {
      const row = el("div", "fact-row");
      row.appendChild(el("span", "k", fact.label));
      row.appendChild(el("span", "v", fact.value));
      this.inspectorBody.appendChild(row);
    }
    if (info.actions.length > 0) {
      const grid = el("div", "btn-grid");
      grid.style.marginTop = "10px";
      for (const action of info.actions) {
        const btn = el("button", `btn${action.kind === "primary" ? " primary" : action.kind === "danger" ? " danger" : ""}`, action.label);
        btn.addEventListener("click", () => onAction?.(action.id));
        grid.appendChild(btn);
      }
      this.inspectorBody.appendChild(grid);
    }
  }

  /** Atualiza apenas os fatos dinâmicos do inspetor. */
  updateInspectorFacts(facts: Array<{ label: string; value: string }>): void {
    const rows = this.inspectorBody.querySelectorAll(".fact-row");
    if (rows.length !== facts.length) return;
    facts.forEach((fact, i) => {
      const row = rows[i]!;
      const v = row.querySelector(".v");
      if (v) v.textContent = fact.value;
    });
  }

  // ------------------------------------------------------------ labels

  setDidacticLabels(labels: Array<{ text: string; x: number; y: number; visible: boolean }>): void {
    // recria de forma simples (poucos rótulos)
    const existing = this.labelLayer.children.length;
    if (existing !== labels.length) {
      this.labelLayer.innerHTML = "";
      for (const l of labels) {
        const node = el("div", "didactic-label", l.text);
        this.labelLayer.appendChild(node);
      }
    }
    labels.forEach((l, i) => {
      const node = this.labelLayer.children[i] as HTMLElement | undefined;
      if (!node) return;
      node.style.left = `${l.x}px`;
      node.style.top = `${l.y}px`;
      node.style.opacity = l.visible ? "1" : "0";
    });
  }

  // ------------------------------------------------------------ help

  toggleHelp(): void {
    if (this.helpModal) {
      this.helpModal.remove();
      this.helpModal = null;
      return;
    }
    const backdrop = el("div", "modal-backdrop");
    const modal = el("div", "modal");
    modal.innerHTML = `
      <h2>Porto 3D — Ajuda</h2>
      <p>Simulação portuária procedural construída inteiramente com Three.js e TypeScript.
      Todos os objetos são gerados por código a partir de uma seed determinística.</p>

      <h3>Controles de navegação</h3>
      <table class="kbd-table">
        <tr><td><kbd>Arrastar esquerdo</kbd></td><td>Rotacionar câmera</td></tr>
        <tr><td><kbd>Scroll</kbd></td><td>Zoom</td></tr>
        <tr><td><kbd>Arrastar direito</kbd></td><td>Deslocar câmera</td></tr>
        <tr><td><kbd>Clique</kbd></td><td>Selecionar objeto</td></tr>
        <tr><td><kbd>Duplo clique</kbd></td><td>Centralizar objeto</td></tr>
        <tr><td><kbd>Espaço</kbd></td><td>Pausar / retomar</td></tr>
        <tr><td><kbd>F</kbd></td><td>Centralizar seleção</td></tr>
        <tr><td><kbd>R</kbd></td><td>Restaurar câmera</td></tr>
        <tr><td><kbd>H</kbd></td><td>Exibir / ocultar ajuda</td></tr>
        <tr><td><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd></td><td>Orbital / Aérea / Isométrica / Cinematográfica</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Cancelar seleção ou sair do modo cinematográfico</td></tr>
      </table>

      <h3>Modo didático</h3>
      <p>Ative o modo didático no painel de controles para exibir rótulos explicativos
      sobre o guindaste STS, o trolley, o spreader, os cabos de içamento, os contêineres
      e a organização do pátio.</p>

      <h3>Modo de depuração</h3>
      <p>Exibe wireframe, eixos, bounding boxes e as trajetórias dos veículos e do trolley.</p>

      <h3>Limitações conhecidas</h3>
      <ul>
        <li>Simulação cinemática (sem motor de física).</li>
        <li>Reflexos na água são estilizados, não ray-traced.</li>
        <li>Desempenho depende da GPU; use o perfil Baixo em GPUs integradas.</li>
      </ul>
    `;
    backdrop.appendChild(modal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) this.toggleHelp();
    });
    this.root.appendChild(backdrop);
    this.helpModal = backdrop;
  }

  toast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add("show");
    window.setTimeout(() => this.toastEl.classList.remove("show"), 2200);
  }
}
