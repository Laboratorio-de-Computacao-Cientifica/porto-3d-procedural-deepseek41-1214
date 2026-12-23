import * as THREE from "three";
import { QUALITY_PRESETS, WORLD, sceneConfig } from "../config/sceneConfig.ts";
import type {
  CameraMode,
  LayerKey,
  QualityLevel,
  SelectableEntity,
  WeatherMode,
} from "../types/index.ts";
import { EventBus } from "../core/EventBus.ts";
import { SceneManager } from "../core/SceneManager.ts";
import { RenderManager } from "../core/RenderManager.ts";
import { CameraManager } from "../core/CameraManager.ts";
import { SimulationManager } from "../core/SimulationManager.ts";
import { InteractionManager } from "../core/InteractionManager.ts";
import { TextureFactory } from "../procedural/TextureFactory.ts";
import { MaterialFactory } from "../procedural/MaterialFactory.ts";
import { GeometryFactory } from "../procedural/GeometryFactory.ts";
import { SeededRandom } from "../procedural/SeededRandom.ts";
import { Ship } from "../entities/ship/Ship.ts";
import { Crane } from "../entities/crane/Crane.ts";
import { ContainerFactory } from "../entities/container/ContainerFactory.ts";
import { ContainerYard } from "../entities/container/ContainerYard.ts";
import { Quay } from "../entities/infrastructure/Quay.ts";
import { Buildings } from "../entities/buildings/Buildings.ts";
import { Buoys, Tugboat, createBreakwater } from "../entities/infrastructure/Marine.ts";
import { Forklift, ReachStacker, Truck } from "../entities/vehicles/Vehicles.ts";
import { Water } from "../environment/Water.ts";
import { Sky } from "../environment/Sky.ts";
import { Lighting } from "../environment/Lighting.ts";
import { Weather } from "../environment/Weather.ts";
import { DayNightCycle } from "../environment/DayNightCycle.ts";
import { RouteManager } from "../simulation/RouteManager.ts";
import { VehicleController } from "../simulation/VehicleController.ts";
import { ControlPanel } from "../ui/ControlPanel.ts";

interface DidacticAnchor {
  text: string;
  position: THREE.Vector3;
}

/**
 * Controlador central da aplicação: inicializa subsistemas, constrói o
 * cenário procedural, executa o loop e integra UI, simulação e câmera.
 */
export class Application {
  private bus = new EventBus();
  private sceneManager = new SceneManager();
  private renderManager: RenderManager;
  private cameraManager: CameraManager;
  private simulation: SimulationManager;
  private interaction: InteractionManager;
  private textures = new TextureFactory();
  private materials: MaterialFactory;
  private geometry = new GeometryFactory();
  private containerFactory: ContainerFactory;

  private water!: Water;
  private sky!: Sky;
  private lighting!: Lighting;
  private weather!: Weather;
  private dayNight!: DayNightCycle;
  private ship!: Ship;
  private crane!: Crane;
  private yard!: ContainerYard;
  private quay!: Quay;
  private buildings!: Buildings;
  private tugboat!: Tugboat;
  private buoys!: Buoys;
  private routeManager = new RouteManager();
  private vehicleController: VehicleController;
  private trucks: Truck[] = [];
  private reachStacker!: ReachStacker;
  private forklift!: Forklift;
  private debugGroup = new THREE.Group();
  private didacticAnchors: DidacticAnchor[] = [];

  private panel: ControlPanel;
  private seed: number;
  private quality: QualityLevel;
  private hour: number;
  private weatherMode: WeatherMode = "clear";
  private didacticEnabled = false;
  private perfVisible = true;
  private lastFrame = performance.now();
  private uiAccum = 0;
  private running = false;
  private disposed = false;
  private contextLost = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private uiRoot: HTMLElement,
    private bootOverlay: HTMLElement,
  ) {
    this.seed = sceneConfig.seed;
    this.quality = sceneConfig.quality;
    this.hour = sceneConfig.environment.hour;

    this.materials = new MaterialFactory(this.textures);
    this.containerFactory = new ContainerFactory(this.geometry, this.materials);

    this.renderManager = new RenderManager(canvas);
    this.cameraManager = new CameraManager(canvas);
    this.simulation = new SimulationManager(this.bus);
    this.interaction = new InteractionManager(canvas, this.sceneManager, this.cameraManager, this.bus);
    this.vehicleController = new VehicleController(this.routeManager);

    this.panel = new ControlPanel(uiRoot, this.buildPanelState(), {
      onCamera: (mode) => this.setCameraMode(mode),
      onPlayPause: () => this.togglePlayPause(),
      onReset: () => this.resetSimulation(),
      onSpeed: (speed) => this.setSpeed(speed),
      onHour: (hour) => this.setHour(hour),
      onAutoCycle: (enabled) => this.dayNight.setAutoCycle(enabled),
      onCycleSpeed: (speed) => this.dayNight.setCycleSpeed(speed),
      onWeather: (mode) => this.setWeather(mode),
      onQuality: (quality) => this.setQuality(quality),
      onLayer: (layer, visible) => this.sceneManager.setLayerVisible(layer, visible),
      onToggleVehicles: (enabled) => this.vehicleController.setEnabled(enabled),
      onToggleCrane: (enabled) => this.crane.setEnabled(enabled),
      onToggleWater: (enabled) => this.water.setAnimated(enabled),
      onToggleShadows: (enabled) => this.renderManager.setShadows(enabled),
      onToggleBloom: (enabled) => this.renderManager.setBloom(enabled),
      onRegenerate: () => this.regenerate(),
      onToggleDidactic: (enabled) => this.setDidactic(enabled),
      onToggleDebug: (enabled) => this.setDebug(enabled),
      onToggleFog: (enabled) => this.dayNight.setFog(enabled),
      onFogDensity: (density) => this.dayNight.setFogDensity(density),
      onFullscreen: () => this.toggleFullscreen(),
      onHelp: () => this.panel.toggleHelp(),
      onTogglePerf: () => {
        this.perfVisible = !this.perfVisible;
        this.panel.setPerfVisible(this.perfVisible);
      },
    });

    this.bindEvents();
    this.buildScene();
    this.setupDebugApi();
  }

  // ------------------------------------------------------------ boot

  private setBoot(progress: number, step: string): void {
    const bar = this.bootOverlay.querySelector<HTMLElement>("#boot-progress");
    const label = this.bootOverlay.querySelector<HTMLElement>("#boot-step");
    if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
    if (label) label.textContent = step;
  }

  private buildPanelState() {
    return {
      cameraMode: "orbital" as CameraMode,
      running: true,
      speed: sceneConfig.simulation.speed,
      hour: this.hour,
      autoCycle: sceneConfig.environment.autoCycle,
      cycleSpeed: sceneConfig.environment.cycleSpeed,
      weather: this.weatherMode,
      quality: this.quality,
      layers: {
        ship: true,
        crane: true,
        containers: true,
        vehicles: true,
        buildings: true,
        lighting: true,
        signage: true,
        marine: true,
        decor: true,
      },
      vehiclesEnabled: sceneConfig.simulation.vehiclesEnabled,
      craneEnabled: sceneConfig.simulation.craneEnabled,
      waterEnabled: sceneConfig.environment.waterAnimation,
      shadowsEnabled: sceneConfig.rendering.shadows,
      bloomEnabled: sceneConfig.rendering.bloom,
      didacticEnabled: false,
      debugEnabled: false,
      fogEnabled: sceneConfig.environment.fogEnabled,
      fogDensity: sceneConfig.environment.fogDensity,
    };
  }

  private buildScene(): void {
    this.setBoot(0.1, "Configurando renderer e pós-processamento");
    this.renderManager.setQuality(this.quality);
    this.renderManager.setupPostProcessing(this.sceneManager.scene, this.cameraManager.camera);

    this.setBoot(0.2, "Gerando ambiente marítimo e céu");
    this.water = new Water(QUALITY_PRESETS[this.quality].waterSegments);
    this.sceneManager.add("marine", this.water.mesh);
    this.sky = new Sky(this.textures);
    this.sceneManager.scene.add(this.sky.group);
    this.lighting = new Lighting();
    this.sceneManager.add("lighting", this.lighting.group);
    this.weather = new Weather(this.textures, this.sceneManager.scene);
    this.sceneManager.scene.add(this.weather.group);

    this.setBoot(0.35, "Construindo cais e infraestrutura");
    this.quay = new Quay(this.geometry, this.materials, this.seed);
    this.sceneManager.add("buildings", this.quay.group);

    this.setBoot(0.5, "Modelando navio porta-contêineres");
    this.ship = new Ship(this.geometry, this.materials, this.containerFactory, {
      length: sceneConfig.ship.length,
      beam: sceneConfig.ship.beam,
      containerLevels: sceneConfig.ship.containerLevels,
      seed: this.seed,
    });
    this.sceneManager.add("ship", this.ship.group);

    this.setBoot(0.62, "Montando guindaste STS");
    this.crane = new Crane(this.geometry, this.materials, this.containerFactory, { seed: this.seed });
    this.sceneManager.add("crane", this.crane.group);

    this.setBoot(0.72, "Organizando pátio de contêineres");
    this.yard = new ContainerYard(
      this.geometry,
      this.materials,
      this.containerFactory,
      this.seed,
      sceneConfig.yard.containerCount,
      sceneConfig.yard.maxStackHeight,
    );
    this.sceneManager.add("containers", this.yard.group);

    this.setBoot(0.82, "Erguendo edificações e torres");
    this.buildings = new Buildings(this.geometry, this.materials, this.seed);
    this.sceneManager.add("buildings", this.buildings.group);
    this.sceneManager.add("lighting", this.buildings.lightTowers);

    this.setBoot(0.9, "Posicionando veículos e embarcações");
    this.buildVehicles();
    this.tugboat = new Tugboat(this.geometry, this.materials);
    this.sceneManager.add("marine", this.tugboat.group);
    this.buoys = new Buoys(this.geometry, this.materials);
    this.sceneManager.add("marine", this.buoys.group);
    this.sceneManager.add("marine", createBreakwater(this.geometry, this.materials));

    this.setBoot(0.96, "Aplicando iluminação e ciclo dia/noite");
    this.dayNight = new DayNightCycle(
      this.lighting,
      this.sky,
      this.water,
      this.weather,
      this.buildings,
      this.sceneManager,
      this.bus,
    );
    this.dayNight.setHour(this.hour);
    this.dayNight.setWeather(this.weatherMode);
    this.dayNight.setFog(sceneConfig.environment.fogEnabled, sceneConfig.environment.fogDensity);

    this.sceneManager.scene.add(this.debugGroup);
    this.debugGroup.visible = false;

    this.registerEntities();
    this.buildDidacticAnchors();

    this.simulation.addUpdatable({
      update: (delta) => this.updateScene(delta),
    });

    this.setBoot(1, "Pronto");
    this.simulation.setState("READY");
    if (sceneConfig.simulation.autoStart) this.simulation.start();
    this.panel.setSimState(this.simulation.getState());
    this.panel.setSpeed(this.simulation.getSpeed());
    this.panel.setQuality(this.quality);
    this.panel.setWeather(this.weatherMode);
    this.panel.setCameraMode("orbital");
    this.panel.setHour(this.hour);
    this.panel.setToggle("vehicles", sceneConfig.simulation.vehiclesEnabled);
    this.panel.setToggle("crane", sceneConfig.simulation.craneEnabled);
    this.panel.setToggle("water", sceneConfig.environment.waterAnimation);
    this.panel.setToggle("shadows", sceneConfig.rendering.shadows);
    this.panel.setToggle("bloom", sceneConfig.rendering.bloom);
    this.panel.setToggle("fog", sceneConfig.environment.fogEnabled);
    this.panel.setToggle("autoCycle", sceneConfig.environment.autoCycle);
    this.panel.setToggle("didactic", false);
    this.panel.setToggle("debug", false);
    this.crane.setEnabled(sceneConfig.simulation.craneEnabled);
    this.vehicleController.setEnabled(sceneConfig.simulation.vehiclesEnabled);
    this.water.setAnimated(sceneConfig.environment.waterAnimation);
    this.renderManager.setShadows(sceneConfig.rendering.shadows);
    this.renderManager.setBloom(sceneConfig.rendering.bloom);
  }

  // ------------------------------------------------------------ veículos

  private buildVehicles(): void {
    const rng = new SeededRandom(this.seed ^ 0x1b873593);

    // rota principal dos caminhões: portaria → via norte-sul → via leste-oeste
    // → área leste → via sul → portaria. Mantém-se nos corredores livres do pátio.
    const truckRoute = this.routeManager.addRoute("truck-main", [
      { x: 4, z: -83, speed: 8 },
      { x: 4, z: -60, speed: 10 },
      { x: 4, z: -30, speed: 10 },
      { x: 4, z: 0, speed: 9 },
      { x: 4, z: 14, speed: 8 },
      { x: 30, z: 14, speed: 7, stop: 2 },
      { x: 70, z: 14, speed: 9 },
      { x: 106, z: 14, speed: 8 },
      { x: 106, z: -20, speed: 9 },
      { x: 106, z: -50, speed: 9 },
      { x: 106, z: -83, speed: 8 },
      { x: 70, z: -83, speed: 9 },
      { x: 30, z: -83, speed: 9 },
    ]);

    const truckColors = [0x2f5d8a, 0xc02a22, 0x2f6b45, 0xd8a020, 0x7a8088];
    const truckCount = sceneConfig.vehicles.trucks;
    for (let i = 0; i < truckCount; i++) {
      const truck = new Truck(
        this.geometry,
        this.materials,
        this.containerFactory,
        `TRK-${String(i + 1).padStart(2, "0")}`,
        truckColors[i % truckColors.length]!,
        i % 2 === 0,
      );
      this.sceneManager.add("vehicles", truck.group);
      this.trucks.push(truck);
      this.vehicleController.addAgent({
        id: truck.id,
        object: truck.group,
        route: truckRoute,
        u: (i / truckCount) * 0.9 + rng.range(0, 0.05),
        speed: 7 + rng.range(0, 2),
        wait: 0,
        wheelRadius: 0.62,
        truck,
        paused: false,
        groundY: 0.4,
      });
    }

    // reach stacker no pátio
    this.reachStacker = new ReachStacker(this.geometry, this.materials);
    this.reachStacker.group.position.set(-40, 0.4, -10);
    this.reachStacker.group.rotation.y = 0.6;
    this.sceneManager.add("vehicles", this.reachStacker.group);

    // empilhadeira próxima ao armazém
    this.forklift = new Forklift(this.geometry, this.materials);
    this.forklift.group.position.set(-52, 0.4, -28.8);
    this.forklift.group.rotation.y = -0.4;
    this.sceneManager.add("vehicles", this.forklift.group);
  }

  // ------------------------------------------------------------ entidades

  private registerEntities(): void {
    // navio
    const shipEntity: SelectableEntity = {
      info: {
        id: "ship",
        name: "NAVIO PORTA-CONTÊINERES",
        type: "Navio cargueiro atracado",
        facts: [
          { label: "Comprimento", value: `${this.ship.config.length} m` },
          { label: "Boca", value: `${this.ship.config.beam} m` },
          { label: "Contêineres", value: String(this.ship.containers.length) },
          { label: "Estado", value: "Atracado" },
        ],
        actions: [
          { id: "focus", label: "Centralizar câmera", kind: "primary" },
          { id: "follow", label: "Acompanhar" },
        ],
        followable: true,
      },
      onAction: (actionId) => this.handleEntityAction("ship", actionId),
    };
    this.sceneManager.registerEntity(shipEntity, this.ship.group);

    // guindaste
    const craneEntity: SelectableEntity = {
      info: {
        id: "crane",
        name: "GUINDASTE PORTUÁRIO STS-01",
        type: "Ship-to-Shore",
        facts: [
          { label: "Altura", value: `${this.crane.config.height} m` },
          { label: "Lança", value: `${this.crane.config.boomLength} m` },
          { label: "Estado", value: this.crane.getStateLabel() },
          { label: "Ciclos", value: String(this.crane.getCycleCount()) },
        ],
        actions: [
          { id: "focus", label: "Centralizar câmera", kind: "primary" },
          { id: "pause", label: "Pausar ciclo" },
          { id: "resume", label: "Retomar ciclo" },
          { id: "reset", label: "Reiniciar operação", kind: "danger" },
        ],
        followable: true,
      },
      liveFacts: () => [
        { label: "Altura", value: `${this.crane.config.height} m` },
        { label: "Lança", value: `${this.crane.config.boomLength} m` },
        { label: "Estado", value: this.crane.getStateLabel() },
        { label: "Ciclos", value: String(this.crane.getCycleCount()) },
        { label: "Contêiner", value: this.crane.getLoadId() ?? "—" },
      ],
      onAction: (actionId) => this.handleEntityAction("crane", actionId),
    };
    this.sceneManager.registerEntity(craneEntity, this.crane.group);

    // contêineres do pátio (instanciados)
    this.registerYardContainers();

    // caminhões
    for (const truck of this.trucks) {
      const entity: SelectableEntity = {
        info: {
          id: truck.id,
          name: `CAMINHÃO ${truck.id}`,
          type: "Transporte de contêiner",
          facts: [
            { label: "Comprimento", value: "16 m" },
            { label: "Estado", value: "Em circulação" },
          ],
          actions: [
            { id: "focus", label: "Centralizar câmera", kind: "primary" },
            { id: "follow", label: "Acompanhar" },
            { id: "pause", label: "Pausar" },
            { id: "resume", label: "Retomar" },
          ],
          followable: true,
        },
        liveFacts: () => {
          const agent = this.vehicleController.getAgents().find((a) => a.id === truck.id);
          return [
            { label: "Comprimento", value: "16 m" },
            { label: "Velocidade", value: `${(agent?.speed ?? 0).toFixed(1)} m/s` },
            { label: "Estado", value: agent?.paused ? "Pausado" : "Em circulação" },
          ];
        },
        onAction: (actionId) => this.handleEntityAction(truck.id, actionId),
      };
      this.sceneManager.registerEntity(entity, truck.group);
    }

    // reach stacker
    const rsEntity: SelectableEntity = {
      info: {
        id: "reach-stacker",
        name: "REACH STACKER RS-01",
        type: "Movimentação de contêineres",
        facts: [
          { label: "Braço", value: "Telescópico articulado" },
          { label: "Estado", value: "Operação demonstrativa" },
        ],
        actions: [
          { id: "focus", label: "Centralizar câmera", kind: "primary" },
          { id: "follow", label: "Acompanhar" },
        ],
        followable: true,
      },
      onAction: (actionId) => this.handleEntityAction("reach-stacker", actionId),
    };
    this.sceneManager.registerEntity(rsEntity, this.reachStacker.group);

    // empilhadeira
    const flEntity: SelectableEntity = {
      info: {
        id: "forklift",
        name: "EMPILHADEIRA FL-01",
        type: "Equipamento auxiliar",
        facts: [
          { label: "Garfos", value: "Móveis (ciclo demonstrativo)" },
          { label: "Estado", value: "Operação demonstrativa" },
        ],
        actions: [{ id: "focus", label: "Centralizar câmera", kind: "primary" }],
      },
      onAction: (actionId) => this.handleEntityAction("forklift", actionId),
    };
    this.sceneManager.registerEntity(flEntity, this.forklift.group);

    // rebocador
    const tugEntity: SelectableEntity = {
      info: {
        id: "tugboat",
        name: "REBOCADOR AUXILIAR",
        type: "Embarcação de apoio",
        facts: [
          { label: "Comprimento", value: "18 m" },
          { label: "Estado", value: "Em manobra" },
        ],
        actions: [
          { id: "focus", label: "Centralizar câmera", kind: "primary" },
          { id: "follow", label: "Acompanhar" },
        ],
        followable: true,
      },
      onAction: (actionId) => this.handleEntityAction("tugboat", actionId),
    };
    this.sceneManager.registerEntity(tugEntity, this.tugboat.group);

    // torres de iluminação
    const towerEntity: SelectableEntity = {
      info: {
        id: "light-towers",
        name: "TORRES DE ILUMINAÇÃO",
        type: "Infraestrutura de iluminação",
        facts: [
          { label: "Altura", value: "30 m" },
          { label: "Quantidade", value: "9 torres" },
          { label: "Estado", value: this.buildings.areTowerLightsOn() ? "Ligadas" : "Desligadas" },
        ],
        actions: [
          { id: "focus", label: "Centralizar câmera", kind: "primary" },
          { id: "lights-on", label: "Ligar iluminação" },
          { id: "lights-off", label: "Desligar iluminação" },
        ],
      },
      liveFacts: () => [
        { label: "Altura", value: "30 m" },
        { label: "Quantidade", value: "9 torres" },
        { label: "Estado", value: this.buildings.areTowerLightsOn() ? "Ligadas" : "Desligadas" },
      ],
      onAction: (actionId) => this.handleEntityAction("light-towers", actionId),
    };
    this.sceneManager.registerEntity(towerEntity, this.buildings.lightTowers);
  }

  private registerYardContainers(): void {
    // Registra as instâncias do pátio como entidades selecionáveis.
    const meshes = this.yard.group.children.filter(
      (c): c is THREE.InstancedMesh => (c as THREE.InstancedMesh).isInstancedMesh,
    );
    let globalIndex = 0;
    for (const mesh of meshes) {
      const entities: Array<{ index: number; entity: SelectableEntity }> = [];
      for (let i = 0; i < mesh.count; i++) {
        const data = this.yard.containers[globalIndex];
        if (!data) break;
        const id = data.id;
        const entity: SelectableEntity = {
          info: {
            id,
            name: `CONTÊINER ${id}`,
            type: `Contêiner ${data.type}`,
            facts: [
              { label: "Tipo", value: data.type },
              { label: "Localização", value: "Pátio" },
              { label: "Posição", value: `${data.position.x.toFixed(0)}, ${data.position.z.toFixed(0)}` },
              { label: "Estado", value: "Armazenado" },
            ],
            actions: [{ id: "focus", label: "Centralizar câmera", kind: "primary" }],
          },
          onAction: (actionId) => this.handleEntityAction(id, actionId),
        };
        entities.push({ index: i, entity });
        globalIndex++;
      }
      this.sceneManager.registerInstancedEntities(mesh, entities);
    }
  }

  private handleEntityAction(id: string, actionId: string): void {
    if (actionId === "focus") {
      this.interaction.focusEntity(id);
      return;
    }
    if (actionId === "follow") {
      const root = this.sceneManager.getEntityRoot(id);
      if (root) {
        this.cameraManager.follow(root);
        this.panel.setCameraMode("follow");
      }
      return;
    }
    if (id === "crane") {
      if (actionId === "pause") this.crane.pause();
      else if (actionId === "resume") this.crane.resume();
      else if (actionId === "reset") this.crane.reset();
      return;
    }
    if (id === "light-towers") {
      if (actionId === "lights-on") this.buildings.setTowerLights(true);
      else if (actionId === "lights-off") this.buildings.setTowerLights(false);
      return;
    }
    if (id.startsWith("TRK-")) {
      if (actionId === "pause") this.vehicleController.pauseAgent(id, true);
      else if (actionId === "resume") this.vehicleController.pauseAgent(id, false);
    }
  }

  // ------------------------------------------------------------ didático

  private buildDidacticAnchors(): void {
    this.didacticAnchors = [
      { text: "Guindaste STS", position: new THREE.Vector3(WORLD.craneX, 62, WORLD.craneRailZ) },
      { text: "Trolley", position: new THREE.Vector3(WORLD.craneX, 48, WORLD.craneRailZ + 20) },
      { text: "Spreader", position: new THREE.Vector3(WORLD.craneX, 26, WORLD.craneRailZ + 26) },
      { text: "Cabos de içamento", position: new THREE.Vector3(WORLD.craneX + 4, 36, WORLD.craneRailZ + 26) },
      { text: "Navio porta-contêineres", position: new THREE.Vector3(WORLD.shipX, 26, WORLD.shipZ) },
      { text: "Pátio de contêineres", position: new THREE.Vector3(-60, 16, -30) },
      { text: "Cais industrial", position: new THREE.Vector3(-40, 8, WORLD.quayEdgeZ - 10) },
      { text: "Torre de iluminação", position: new THREE.Vector3(40, 34, 40) },
      { text: "Armazém", position: new THREE.Vector3(-78, 18, -52) },
      { text: "Portaria", position: new THREE.Vector3(0, 8, -84) },
    ];
  }

  private setDidactic(enabled: boolean): void {
    this.didacticEnabled = enabled;
    if (!enabled) this.panel.setDidacticLabels([]);
  }

  private updateDidacticLabels(): void {
    if (!this.didacticEnabled) return;
    const camera = this.cameraManager.camera;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const labels = this.didacticAnchors.map((anchor) => {
      const projected = anchor.position.clone().project(camera);
      const visible = projected.z < 1 && projected.z > -1;
      return {
        text: anchor.text,
        x: (projected.x * 0.5 + 0.5) * width,
        y: (-projected.y * 0.5 + 0.5) * height,
        visible,
      };
    });
    this.panel.setDidacticLabels(labels);
  }

  // ------------------------------------------------------------ debug

  private setDebug(enabled: boolean): void {
    this.debugGroup.visible = enabled;
    if (enabled) this.buildDebugHelpers();
    this.sceneManager.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && "wireframe" in m) (m as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    });
  }

  private buildDebugHelpers(): void {
    if (this.debugGroup.children.length > 0) return;
    // eixos
    const axes = new THREE.AxesHelper(60);
    axes.position.set(0, 0.2, 0);
    this.debugGroup.add(axes);

    // bounding boxes das entidades principais
    for (const root of [this.ship.group, this.crane.group, this.yard.group]) {
      const box = new THREE.Box3().setFromObject(root);
      const helper = new THREE.Box3Helper(box, 0x4fd8ff);
      this.debugGroup.add(helper);
    }

    // trajetórias dos veículos
    const route = this.routeManager.getRoute("truck-main");
    if (route) {
      const line = this.routeManager.createDebugLine(route, 0xffd24a);
      line.position.y = 0.4;
      this.debugGroup.add(line);
    }

    // trajetória do trolley (linha ao longo da lança)
    const trolleyLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(WORLD.craneX, 44.5, WORLD.craneRailZ - 10),
        new THREE.Vector3(WORLD.craneX, 44.5, WORLD.craneRailZ + 42),
      ]),
      new THREE.LineBasicMaterial({ color: 0x4fd8ff }),
    );
    this.debugGroup.add(trolleyLine);
  }

  // ------------------------------------------------------------ loop

  private updateScene(delta: number): void {
    this.ship.update(delta);
    this.crane.update(delta);
    this.buildings.update(delta);
    this.tugboat.update(delta);
    this.buoys.update(delta);
    this.forklift.update(delta);
    this.reachStacker.update(delta);
    this.vehicleController.update(delta);
    // cancela abre quando um caminhão se aproxima da portaria
    const gateNear = this.trucks.some((t) => {
      const p = t.group.position;
      return p.z < -70 && p.z > -95 && p.x > -12 && p.x < 16;
    });
    this.buildings.setGateOpen(gateNear);
    this.water.update(delta);
    this.sky.update(delta);
    this.weather.update(delta);
    this.dayNight.update(delta);
    this.interaction.update();
  }

  private frame = (now: number): void => {
    if (this.disposed) return;
    requestAnimationFrame(this.frame);

    // o timestamp do rAF pode ser anterior ao performance.now() do boot
    const rawDelta = Math.max(0, Math.min(0.1, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    if (!this.contextLost) {
      const scaled = this.simulation.tick(rawDelta);
      // animações visuais continuam mesmo pausadas (água, luzes)
      if (scaled === 0) {
        this.water.update(rawDelta);
        this.sky.update(rawDelta);
        this.weather.update(rawDelta);
      }
      this.cameraManager.update(rawDelta);
      this.renderManager.render(this.sceneManager.scene, this.cameraManager.camera, rawDelta * 1000);
    }

    this.uiAccum += rawDelta;
    if (this.uiAccum > 0.2) {
      this.uiAccum = 0;
      this.updateUi();
    }
    this.updateDidacticLabels();
  };

  private updateUi(): void {
    const stats = this.renderManager.getStats();
    this.panel.setFps(stats.fps);
    if (this.perfVisible) {
      this.panel.updatePerf({
        ...stats,
        quality: this.quality,
        entities: this.sceneManager.getPickables().length,
      });
    }
    const selectedId = this.interaction.getSelectedId();
    if (selectedId) {
      const entity = this.sceneManager.getEntity(selectedId);
      if (entity?.liveFacts) {
        this.panel.updateInspectorFacts(entity.liveFacts());
      }
    }
  }

  // ------------------------------------------------------------ eventos

  private bindEvents(): void {
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored);

    this.bus.on("SELECTION_CHANGED", (id) => {
      const entityId = id as string | null;
      if (!entityId) {
        this.panel.showInspector(null);
        return;
      }
      const entity = this.sceneManager.getEntity(entityId);
      if (!entity) return;
      const facts = entity.liveFacts ? entity.liveFacts() : entity.info.facts;
      this.panel.showInspector(
        {
          name: entity.info.name,
          type: entity.info.type,
          facts,
          actions: entity.info.actions,
        },
        (actionId) => entity.onAction?.(actionId),
      );
    });

    this.bus.on("SIM_STATE_CHANGED", (state) => {
      this.panel.setSimState(state as string);
    });
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderManager.resize(w, h);
    this.cameraManager.resize(w, h);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.showError(
      "Contexto WebGL perdido",
      "O contexto gráfico foi perdido. A aplicação tentará recuperar automaticamente. Se o problema persistir, recarregue a página.",
    );
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
    this.hideError();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
      return;
    }
    switch (e.key) {
      case " ":
        e.preventDefault();
        this.togglePlayPause();
        break;
      case "f":
      case "F": {
        const id = this.interaction.getSelectedId();
        if (id) this.interaction.focusEntity(id);
        break;
      }
      case "r":
      case "R":
        this.cameraManager.reset();
        this.panel.setCameraMode("orbital");
        break;
      case "h":
      case "H":
        this.panel.toggleHelp();
        break;
      case "1":
        this.setCameraMode("orbital");
        break;
      case "2":
        this.setCameraMode("aerial");
        break;
      case "3":
        this.setCameraMode("isometric");
        break;
      case "4":
        this.setCameraMode("cinematic");
        break;
      case "Escape":
        if (this.cameraManager.getMode() === "cinematic") {
          this.setCameraMode("orbital");
        } else {
          this.interaction.select(null);
        }
        break;
    }
  };

  // ------------------------------------------------------------ ações

  private togglePlayPause(): void {
    this.simulation.togglePause();
    this.panel.setSimState(this.simulation.getState());
  }

  private resetSimulation(): void {
    this.simulation.reset();
    this.crane.reset();
    this.simulation.start();
    this.panel.setSimState(this.simulation.getState());
    this.panel.toast("Simulação reiniciada");
  }

  private setSpeed(speed: number): void {
    this.simulation.setSpeed(speed);
    this.panel.setSpeed(speed);
  }

  private setHour(hour: number): void {
    this.hour = hour;
    this.dayNight.setHour(hour);
    this.panel.setHour(hour);
  }

  private setWeather(mode: WeatherMode): void {
    this.weatherMode = mode;
    this.dayNight.setWeather(mode);
    this.panel.setWeather(mode);
  }

  private setQuality(quality: QualityLevel): void {
    this.quality = quality;
    const preset = QUALITY_PRESETS[quality];
    this.renderManager.setQuality(quality);
    this.renderManager.setShadows(preset.shadows);
    this.renderManager.setBloom(preset.bloom);
    this.lighting.setShadowMapSize(preset.shadowMapSize);
    this.weather.setParticleScale(preset.particleScale);
    this.panel.setQuality(quality);
    this.panel.setToggle("shadows", preset.shadows);
    this.panel.setToggle("bloom", preset.bloom);
    this.bus.emit("QUALITY_CHANGED", quality);
  }

  private setCameraMode(mode: CameraMode): void {
    this.cameraManager.setMode(mode);
    this.panel.setCameraMode(mode);
    this.bus.emit("CAMERA_CHANGED", mode);
  }

  private toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {
        this.panel.toast("Tela cheia não disponível");
      });
    }
  }

  /** Regenera o cenário com uma nova seed. */
  private regenerate(): void {
    this.seed = Math.floor(Math.random() * 1_000_000) + 1;
    this.panel.toast(`Regenerando cenário (seed ${this.seed})…`);
    this.disposeScene();
    this.sceneManager.clear();
    this.vehicleController = new VehicleController(this.routeManager);
    this.routeManager.dispose();
    this.trucks = [];
    this.buildScene();
    this.bus.emit("SCENE_REGENERATED", this.seed);
  }

  private disposeScene(): void {
    this.ship?.dispose();
    this.crane?.dispose();
    this.yard?.dispose();
    this.weather?.dispose();
    this.water?.dispose();
    this.containerFactory.dispose();
  }

  // ------------------------------------------------------------ erros

  private showError(title: string, message: string): void {
    this.hideError();
    const overlay = document.createElement("div");
    overlay.className = "error-overlay";
    overlay.id = "error-overlay";
    overlay.innerHTML = `<div class="error-card"><h2>${title}</h2><p>${message}</p></div>`;
    document.body.appendChild(overlay);
  }

  private hideError(): void {
    document.getElementById("error-overlay")?.remove();
  }

  // ------------------------------------------------------------ API debug

  private setupDebugApi(): void {
    const api = {
      ready: true,
      getState: () => ({
        simState: this.simulation.getState(),
        speed: this.simulation.getSpeed(),
        hour: this.dayNight.getHour(),
        weather: this.dayNight.getWeather(),
        quality: this.quality,
        cameraMode: this.cameraManager.getMode(),
        selectedId: this.interaction.getSelectedId(),
        craneState: this.crane.getState(),
        craneCycles: this.crane.getCycleCount(),
        containerCount: this.yard.getContainerCount(),
        shipContainers: this.ship.containers.length,
        truckCount: this.trucks.length,
        seed: this.seed,
        stats: this.renderManager.getStats(),
      }),
      setCamera: (mode: CameraMode) => this.setCameraMode(mode),
      setCameraPose: (pos: [number, number, number], target: [number, number, number]) => {
        this.cameraManager.setMode("orbital");
        this.cameraManager.animateTo(
          new THREE.Vector3(...pos),
          new THREE.Vector3(...target),
          0.01,
        );
      },
      setHour: (hour: number) => this.setHour(hour),
      setWeather: (mode: WeatherMode) => this.setWeather(mode),
      setQuality: (quality: QualityLevel) => this.setQuality(quality),
      setSpeed: (speed: number) => this.setSpeed(speed),
      pause: () => this.simulation.pause(),
      resume: () => this.simulation.start(),
      select: (id: string | null) => this.interaction.select(id),
      focus: (id: string) => this.interaction.focusEntity(id),
      setDidactic: (enabled: boolean) => {
        this.setDidactic(enabled);
        this.panel.setToggle("didactic", enabled);
      },
      setDebug: (enabled: boolean) => {
        this.setDebug(enabled);
        this.panel.setToggle("debug", enabled);
      },
      setPanelsVisible: (visible: boolean) => {
        this.uiRoot.style.display = visible ? "" : "none";
      },
      setLayer: (layer: LayerKey, visible: boolean) => {
        this.sceneManager.setLayerVisible(layer, visible);
        this.panel.setLayer(layer, visible);
      },
      follow: (id: string) => {
        const root = this.sceneManager.getEntityRoot(id);
        if (!root) return;
        this.cameraManager.follow(root);
        this.panel.setCameraMode("follow");
      },
      setCraneEnabled: (enabled: boolean) => this.crane.setEnabled(enabled),
      startCraneCycle: () => this.crane.startCycle(),
      advanceTime: (seconds: number) => {
        // avança a simulação em passos fixos para estados determinísticos
        const step = 1 / 30;
        let remaining = seconds;
        while (remaining > 0) {
          const dt = Math.min(step, remaining);
          this.simulation.tick(dt);
          remaining -= dt;
        }
      },
      regenerate: () => this.regenerate(),
      getSceneInfo: () => ({
        layers: this.sceneManager.getLayerVisibility(),
        pickables: this.sceneManager.getPickables().length,
      }),
    };
    (window as unknown as { __PORTO__: typeof api }).__PORTO__ = api;
  }

  // ------------------------------------------------------------ ciclo de vida

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrame = performance.now();
    requestAnimationFrame(this.frame);
    window.setTimeout(() => {
      this.bootOverlay.classList.add("hidden");
      window.setTimeout(() => {
        this.bootOverlay.style.display = "none";
      }, 600);
    }, 250);
  }

  dispose(): void {
    this.disposed = true;
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.disposeScene();
    this.interaction.dispose();
    this.cameraManager.dispose();
    this.renderManager.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.geometry.dispose();
    this.routeManager.dispose();
  }
}
