import * as THREE from "three";
import type { Lighting } from "./Lighting.ts";
import type { Sky } from "./Sky.ts";
import type { Water } from "./Water.ts";
import type { Weather } from "./Weather.ts";
import type { Buildings } from "../entities/buildings/Buildings.ts";
import type { SceneManager } from "../core/SceneManager.ts";
import type { EventBus } from "../core/EventBus.ts";
import type { WeatherMode } from "../types/index.ts";

/**
 * Coordena o ciclo dia/noite: sol, céu, água, neblina, exposição e luzes
 * emissivas das edificações.
 */
export class DayNightCycle {
  private hour = 16.5;
  private autoCycle = false;
  private cycleSpeed = 1;
  private weather: WeatherMode = "clear";
  private fogEnabled = true;
  private fogDensity = 0.0011;
  private nightFactor = 0;

  constructor(
    private lighting: Lighting,
    private sky: Sky,
    private water: Water,
    private weatherFx: Weather,
    private buildings: Buildings,
    private sceneManager: SceneManager,
    private bus: EventBus,
  ) {
    this.apply();
  }

  setHour(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
    this.apply();
    this.bus.emit("TIME_CHANGED", this.hour);
  }

  getHour(): number {
    return this.hour;
  }

  setAutoCycle(enabled: boolean): void {
    this.autoCycle = enabled;
  }

  isAutoCycle(): boolean {
    return this.autoCycle;
  }

  setCycleSpeed(speed: number): void {
    this.cycleSpeed = Math.max(0.1, Math.min(20, speed));
  }

  getCycleSpeed(): number {
    return this.cycleSpeed;
  }

  setWeather(mode: WeatherMode): void {
    this.weather = mode;
    this.weatherFx.setMode(mode);
    this.apply();
    this.bus.emit("WEATHER_CHANGED", mode);
  }

  getWeather(): WeatherMode {
    return this.weather;
  }

  setFog(enabled: boolean, density?: number): void {
    this.fogEnabled = enabled;
    if (density !== undefined) this.fogDensity = density;
    this.apply();
  }

  setFogDensity(density: number): void {
    this.fogDensity = density;
    this.apply();
  }

  getNightFactor(): number {
    return this.nightFactor;
  }

  private apply(): void {
    const state = this.lighting.setHour(this.hour);
    this.nightFactor = state.nightFactor;

    this.sky.setColors(state.skyTop, state.skyHorizon, state.sunColor);
    this.sky.setSunDirection(state.sunDirection);
    this.sky.setNightFactor(state.nightFactor);

    // água
    const u = this.water.uniforms;
    u.uSkyColor.value.copy(state.skyHorizon);
    u.uSunColor.value.copy(state.sunColor);
    u.uSunDirection.value.copy(state.sunDirection);
    u.uSunIntensity.value = state.sunIntensity;
    u.uNightFactor.value = state.nightFactor;
    u.uRainFactor.value = this.weather === "rain" ? 1 : 0;
    u.uDeepColor.value.setHex(0x0d3a52).lerp(new THREE.Color(0x050d18), state.nightFactor * 0.8);
    u.uShallowColor.value.setHex(0x1f6f8b).lerp(new THREE.Color(0x0a1a2a), state.nightFactor * 0.8);

    // neblina
    const fogColor = state.skyHorizon.clone();
    if (this.weather === "rain") fogColor.lerp(new THREE.Color(0x6a7a88), 0.5);
    const density = this.fogEnabled
      ? this.weather === "fog"
        ? Math.max(this.fogDensity, 0.006)
        : this.weather === "rain"
          ? Math.max(this.fogDensity, 0.0035)
          : this.fogDensity
      : 0;
    this.sceneManager.scene.fog = density > 0 ? new THREE.FogExp2(fogColor.getHex(), density) : null;
    u.uFogDensity.value = density;
    u.uFogColor.value.copy(fogColor);

    // luzes das torres e janelas
    const lightsOn = state.nightFactor > 0.35;
    this.buildings.setTowerLights(lightsOn);
    this.bus.emit("LIGHTS_ENABLED", lightsOn);
  }

  update(delta: number): void {
    if (this.autoCycle) {
      this.hour = (this.hour + delta * 0.05 * this.cycleSpeed) % 24;
      this.apply();
    }
  }
}
