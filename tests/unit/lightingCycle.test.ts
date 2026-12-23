import { describe, expect, it } from "vitest";
import { Lighting } from "../../src/environment/Lighting.ts";

describe("Lighting — ciclo dia/noite", () => {
  it("meio-dia tem fator diurno alto e noite baixo", () => {
    const lighting = new Lighting();
    const noon = lighting.computeState(12);
    const midnight = lighting.computeState(0);
    expect(noon.nightFactor).toBeLessThan(0.05);
    expect(midnight.nightFactor).toBeGreaterThan(0.9);
    expect(noon.sunIntensity).toBeGreaterThan(midnight.sunIntensity);
  });

  it("pôr do sol tem fator de crepúsculo e luz quente", () => {
    const lighting = new Lighting();
    const sunset = lighting.computeState(18.1);
    expect(sunset.sunColor.r).toBeGreaterThan(sunset.sunColor.b);
  });

  it("posição do sol acompanha a hora", () => {
    const lighting = new Lighting();
    const morning = lighting.computeState(8);
    const afternoon = lighting.computeState(16);
    expect(morning.sunDirection.x).not.toBeCloseTo(afternoon.sunDirection.x, 2);
  });

  it("setHour atualiza o estado interno", () => {
    const lighting = new Lighting();
    const state = lighting.setHour(21);
    expect(state.hour).toBe(21);
    expect(lighting.getState().hour).toBe(21);
  });

  it("exposição e ambiente permanecem em faixas razoáveis", () => {
    const lighting = new Lighting();
    for (let h = 0; h < 24; h += 0.5) {
      const s = lighting.computeState(h);
      expect(s.exposure).toBeGreaterThan(0.5);
      expect(s.exposure).toBeLessThan(2);
      expect(s.ambientIntensity).toBeGreaterThan(0);
      expect(s.sunIntensity).toBeGreaterThan(0);
    }
  });
});
