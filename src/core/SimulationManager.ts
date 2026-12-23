import type { SimulationState } from "../types/index.ts";
import { EventBus } from "./EventBus.ts";

export interface Updatable {
  update(delta: number, elapsed: number): void;
}

/**
 * Relógio virtual e controle temporal da simulação.
 * O delta é limitado para evitar saltos após pausas/abas inativas.
 */
export class SimulationManager {
  private state: SimulationState = "INITIALIZING";
  private speed = 1;
  private elapsed = 0;
  private virtualHour = 16.5;
  private updatables: Updatable[] = [];
  private maxDelta = 0.1;

  constructor(private bus: EventBus) {}

  getState(): SimulationState {
    return this.state;
  }

  setState(state: SimulationState): void {
    if (this.state === state) return;
    this.state = state;
    this.bus.emit("SIM_STATE_CHANGED", state);
  }

  getSpeed(): number {
    return this.speed;
  }

  setSpeed(speed: number): void {
    this.speed = Math.max(0.05, Math.min(8, speed));
  }

  getElapsed(): number {
    return this.elapsed;
  }

  getVirtualHour(): number {
    return this.virtualHour;
  }

  setVirtualHour(hour: number): void {
    this.virtualHour = ((hour % 24) + 24) % 24;
  }

  addUpdatable(u: Updatable): void {
    this.updatables.push(u);
  }

  removeUpdatable(u: Updatable): void {
    this.updatables = this.updatables.filter((x) => x !== u);
  }

  clearUpdatables(): void {
    this.updatables = [];
  }

  start(): void {
    this.setState("RUNNING");
  }

  pause(): void {
    this.setState("PAUSED");
  }

  togglePause(): void {
    if (this.state === "RUNNING") this.pause();
    else if (this.state === "PAUSED" || this.state === "READY") this.start();
  }

  reset(): void {
    this.elapsed = 0;
    this.setState("READY");
  }

  /** Avança a simulação. Retorna o delta escalado aplicado. */
  tick(rawDelta: number): number {
    const clamped = Math.min(rawDelta, this.maxDelta);
    if (this.state !== "RUNNING") return 0;
    const scaled = clamped * this.speed;
    this.elapsed += scaled;
    for (const u of this.updatables) u.update(scaled, this.elapsed);
    return scaled;
  }
}
