import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { RouteManager } from "../../src/simulation/RouteManager.ts";
import { VehicleController } from "../../src/simulation/VehicleController.ts";
import { SimulationManager } from "../../src/core/SimulationManager.ts";
import { EventBus } from "../../src/core/EventBus.ts";

describe("RouteManager", () => {
  it("cria rota fechada com comprimento positivo", () => {
    const rm = new RouteManager();
    const route = rm.addRoute("test", [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ]);
    expect(route.length).toBeGreaterThan(0);
    expect(route.curve.closed).toBe(true);
  });

  it("amostra posição e tangente normalizadas", () => {
    const rm = new RouteManager();
    const route = rm.addRoute("test", [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
      { x: 20, z: 20 },
      { x: 0, z: 20 },
    ]);
    const s0 = rm.sample(route, 0);
    const s1 = rm.sample(route, 0.5);
    expect(s0.position).toBeInstanceOf(THREE.Vector3);
    expect(s0.tangent.length()).toBeCloseTo(1, 3);
    expect(s1.position.distanceTo(s0.position)).toBeGreaterThan(1);
  });

  it("normaliza u fora de [0,1)", () => {
    const rm = new RouteManager();
    const route = rm.addRoute("test", [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
    ]);
    const a = rm.sample(route, 0.25);
    const b = rm.sample(route, 1.25);
    expect(a.position.distanceTo(b.position)).toBeLessThan(0.001);
  });
});

describe("VehicleController", () => {
  it("avança o agente ao longo da rota e orienta pela tangente", () => {
    const rm = new RouteManager();
    const route = rm.addRoute("loop", [
      { x: 0, z: 0 },
      { x: 40, z: 0 },
      { x: 40, z: 40 },
      { x: 0, z: 40 },
    ]);
    const controller = new VehicleController(rm);
    const object = new THREE.Object3D();
    controller.addAgent({
      id: "v1",
      object,
      route,
      u: 0,
      speed: 10,
      wait: 0,
      wheelRadius: 0.5,
      paused: false,
    });
    const start = object.position.clone();
    controller.update(1);
    expect(object.position.distanceTo(start)).toBeGreaterThan(1);
    expect(Number.isFinite(object.rotation.y)).toBe(true);
  });

  it("respeita pausa do agente e desativação global", () => {
    const rm = new RouteManager();
    const route = rm.addRoute("loop", [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
      { x: 20, z: 20 },
    ]);
    const controller = new VehicleController(rm);
    const object = new THREE.Object3D();
    controller.addAgent({
      id: "v1",
      object,
      route,
      u: 0,
      speed: 10,
      wait: 0,
      wheelRadius: 0.5,
      paused: true,
    });
    controller.update(1);
    expect(object.position.length()).toBe(0);

    controller.pauseAgent("v1", false);
    controller.setEnabled(false);
    controller.update(1);
    expect(object.position.length()).toBe(0);

    controller.setEnabled(true);
    controller.update(1);
    expect(object.position.length()).toBeGreaterThan(0);
  });
});

describe("SimulationManager", () => {
  it("transita entre estados e emite eventos", () => {
    const bus = new EventBus();
    const sim = new SimulationManager(bus);
    const events: string[] = [];
    bus.on("SIM_STATE_CHANGED", (s) => events.push(String(s)));
    sim.start();
    expect(sim.getState()).toBe("RUNNING");
    sim.pause();
    expect(sim.getState()).toBe("PAUSED");
    sim.reset();
    expect(sim.getState()).toBe("READY");
    expect(events).toEqual(["RUNNING", "PAUSED", "READY"]);
  });

  it("aplica escala temporal e limita delta excessivo", () => {
    const bus = new EventBus();
    const sim = new SimulationManager(bus);
    sim.start();
    sim.setSpeed(2);
    const applied = sim.tick(0.05);
    expect(applied).toBeCloseTo(0.1, 5);
    // delta excessivo é limitado a 0.1s
    const clamped = sim.tick(5);
    expect(clamped).toBeCloseTo(0.2, 5);
  });

  it("não avança quando pausado", () => {
    const bus = new EventBus();
    const sim = new SimulationManager(bus);
    sim.start();
    sim.pause();
    expect(sim.tick(0.05)).toBe(0);
    expect(sim.getElapsed()).toBe(0);
  });

  it("atualiza entidades registradas com delta escalado", () => {
    const bus = new EventBus();
    const sim = new SimulationManager(bus);
    let total = 0;
    sim.addUpdatable({ update: (d) => (total += d) });
    sim.start();
    sim.setSpeed(4);
    sim.tick(0.05);
    expect(total).toBeCloseTo(0.2, 5);
  });

  it("normaliza o horário virtual", () => {
    const bus = new EventBus();
    const sim = new SimulationManager(bus);
    sim.setVirtualHour(25);
    expect(sim.getVirtualHour()).toBeCloseTo(1, 5);
    sim.setVirtualHour(-1);
    expect(sim.getVirtualHour()).toBeCloseTo(23, 5);
  });
});
