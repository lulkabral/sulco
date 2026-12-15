import { describe, expect, it } from "vitest";
import { auraAllowed, auraSpots, seededRandom } from "./aura";

describe("auraAllowed", () => {
  it("só nas paletas escolhidas", () => {
    expect(["preto", "papel", "esmeralda", "ceu"].every(auraAllowed)).toBe(true);
    expect(auraAllowed("tomate")).toBe(false);
    expect(auraAllowed("cover")).toBe(false);
  });
});

describe("auraSpots", () => {
  it("mesma semente, mesmo desenho; outra semente, outro", () => {
    expect(auraSpots("luaulp-1month", 1080, 1920)).toEqual(auraSpots("luaulp-1month", 1080, 1920));
    expect(auraSpots("luaulp-1month", 1080, 1920)).not.toEqual(auraSpots("rj-1month", 1080, 1920));
  });

  it("os centros ficam dentro do card", () => {
    for (const seed of ["a", "b", "luaulp", "x-12month"]) {
      for (const s of auraSpots(seed, 1080, 1080)) {
        expect(s.x).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(1080);
        expect(s.y).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(1080);
      }
    }
  });

  it("sorteio fica entre 0 e 1", () => {
    const r = seededRandom("teste");
    for (let i = 0; i < 100; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
