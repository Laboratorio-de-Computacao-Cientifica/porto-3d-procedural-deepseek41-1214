import { describe, expect, it } from "vitest";
import { SeededRandom } from "../../src/procedural/SeededRandom.ts";

describe("SeededRandom", () => {
  it("produz a mesma sequência para a mesma seed", () => {
    const a = new SeededRandom(2026);
    const b = new SeededRandom(2026);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it("produz sequências diferentes para seeds diferentes", () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    expect(a.next()).not.toBe(b.next());
  });

  it("mantém valores no intervalo [0,1)", () => {
    const rng = new SeededRandom(42);
    for (let i = 0; i < 500; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("range e int respeitam os limites", () => {
    const rng = new SeededRandom(7);
    for (let i = 0; i < 200; i++) {
      const r = rng.range(-5, 5);
      expect(r).toBeGreaterThanOrEqual(-5);
      expect(r).toBeLessThan(5);
      const n = rng.int(1, 4);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(4);
      expect(Number.isInteger(n)).toBe(true);
    }
  });

  it("shuffle é determinístico e preserva os elementos", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = new SeededRandom(99).shuffle(items);
    const b = new SeededRandom(99).shuffle(items);
    expect(a).toEqual(b);
    expect(a.slice().sort((x, y) => x - y)).toEqual(items);
  });

  it("derive gera sub-geradores determinísticos", () => {
    const base = new SeededRandom(2026);
    const d1 = base.derive("containers");
    const d2 = new SeededRandom(2026).derive("containers");
    expect(d1.next()).toBe(d2.next());
  });
});
