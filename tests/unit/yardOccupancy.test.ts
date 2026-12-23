import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GeometryFactory } from "../../src/procedural/GeometryFactory.ts";
import { MaterialFactory } from "../../src/procedural/MaterialFactory.ts";
import { TextureFactory } from "../../src/procedural/TextureFactory.ts";
import { ContainerFactory } from "../../src/entities/container/ContainerFactory.ts";
import { ContainerYard } from "../../src/entities/container/ContainerYard.ts";

function createYard(seed = 2026, count = 60, maxStack = 4): ContainerYard {
  const textures = new TextureFactory();
  (textures as unknown as { containerSide: () => THREE.Texture }).containerSide = () =>
    new THREE.Texture();
  const materials = new MaterialFactory(textures);
  const geometry = new GeometryFactory();
  const containerFactory = new ContainerFactory(geometry, materials);
  return new ContainerYard(geometry, materials, containerFactory, seed, count, maxStack);
}

describe("ContainerYard — ocupação de posições", () => {
  it("gera contêineres respeitando o limite configurado", () => {
    const yard = createYard(2026, 60, 4);
    expect(yard.getContainerCount()).toBeGreaterThan(0);
    expect(yard.getContainerCount()).toBeLessThanOrEqual(60);
  });

  it("é reprodutível com a mesma seed", () => {
    const a = createYard(1234, 40, 3);
    const b = createYard(1234, 40, 3);
    expect(a.getContainerCount()).toBe(b.getContainerCount());
    expect(a.containers.map((c) => c.position)).toEqual(b.containers.map((c) => c.position));
  });

  it("não sobrepõe contêineres na mesma posição e nível", () => {
    const yard = createYard(2026, 120, 4);
    const keys = new Set<string>();
    for (const c of yard.containers) {
      const key = `${c.position.x.toFixed(1)}:${c.position.z.toFixed(1)}:${c.position.y.toFixed(1)}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
  });

  it("respeita a altura máxima de pilha", () => {
    const maxStack = 3;
    const yard = createYard(2026, 120, maxStack);
    const levelHeight = 2.62;
    for (const c of yard.containers) {
      const level = Math.round(c.position.y / levelHeight - 0.5);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThan(maxStack);
    }
  });

  it("occupy/release controlam a ocupação de um slot", () => {
    const yard = createYard(2026, 10, 2);
    const x = 999;
    const z = 999;
    expect(yard.isSlotFree(x, z, 0)).toBe(true);
    expect(yard.occupy(x, z, 0)).toBe(true);
    expect(yard.isSlotFree(x, z, 0)).toBe(false);
    expect(yard.occupy(x, z, 0)).toBe(false);
    yard.release(x, z, 0);
    expect(yard.isSlotFree(x, z, 0)).toBe(true);
  });

  it("todos os contêineres têm dados válidos", () => {
    const yard = createYard(2026, 80, 4);
    for (const c of yard.containers) {
      expect(c.id).toMatch(/^YRD-\d{4}$/);
      expect(["20ft", "40ft", "high-cube", "reefer"]).toContain(c.type);
      expect(c.location).toBe("yard");
      expect(c.status).toBe("stored");
    }
  });
});
