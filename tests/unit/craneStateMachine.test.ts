import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GeometryFactory } from "../../src/procedural/GeometryFactory.ts";
import { MaterialFactory } from "../../src/procedural/MaterialFactory.ts";
import { TextureFactory } from "../../src/procedural/TextureFactory.ts";
import { ContainerFactory } from "../../src/entities/container/ContainerFactory.ts";
import { Crane, CRANE_STATE_LABELS } from "../../src/entities/crane/Crane.ts";

/**
 * Testes da máquina de estados do guindaste.
 * O ambiente de teste é Node (sem DOM), então as texturas em Canvas são
 * substituídas por texturas vazias — a lógica de estados não depende delas.
 */
function createCrane(): Crane {
  const textures = new TextureFactory();
  // stub de CanvasTexture para ambiente Node
  (textures as unknown as { containerSide: () => THREE.Texture }).containerSide = () =>
    new THREE.Texture();
  (textures as unknown as { containerDoors: () => THREE.Texture }).containerDoors = () =>
    new THREE.Texture();
  const materials = new MaterialFactory(textures);
  const geometry = new GeometryFactory();
  const containerFactory = new ContainerFactory(geometry, materials);
  return new Crane(geometry, materials, containerFactory, { seed: 1 });
}

describe("Crane — máquina de estados", () => {
  it("inicia em IDLE e não avança sem comando", () => {
    const crane = createCrane();
    expect(crane.getState()).toBe("IDLE");
    crane.update(1);
    expect(crane.getState()).toBe("IDLE");
  });

  it("percorre o ciclo completo e incrementa o contador", () => {
    const crane = createCrane();
    crane.startCycle();
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      crane.update(0.1);
      seen.add(crane.getState());
    }
    expect(seen.has("POSITION_TROLLEY")).toBe(true);
    expect(seen.has("LOWER_SPREADER")).toBe(true);
    expect(seen.has("LOCK")).toBe(true);
    expect(seen.has("HOIST")).toBe(true);
    expect(seen.has("TRAVEL")).toBe(true);
    expect(seen.has("LOWER_LOAD")).toBe(true);
    expect(seen.has("UNLOCK")).toBe(true);
    expect(seen.has("RETRACT")).toBe(true);
    expect(seen.has("RETURN")).toBe(true);
    expect(crane.getCycleCount()).toBeGreaterThanOrEqual(1);
  });

  it("pausa congela o estado e retomar continua", () => {
    const crane = createCrane();
    crane.startCycle();
    crane.update(0.5);
    const stateBefore = crane.getState();
    crane.pause();
    for (let i = 0; i < 50; i++) crane.update(0.1);
    expect(crane.getState()).toBe(stateBefore);
    crane.resume();
    crane.update(0.5);
    expect(crane.getState()).not.toBe("IDLE");
  });

  it("reset limpa ciclos e volta para IDLE", () => {
    const crane = createCrane();
    crane.startCycle();
    for (let i = 0; i < 600; i++) crane.update(0.1);
    expect(crane.getCycleCount()).toBeGreaterThan(0);
    crane.reset();
    expect(crane.getState()).toBe("IDLE");
    expect(crane.getCycleCount()).toBe(0);
    expect(crane.getLoadId()).toBeNull();
  });

  it("todos os estados têm rótulo em português", () => {
    for (const label of Object.values(CRANE_STATE_LABELS)) {
      expect(label.length).toBeGreaterThan(0);
    }
  });
});
