import { describe, expect, it } from "vitest";
import { genreWordSizes, hoursAndMinutes, shareOfTotal } from "./stories-math";

describe("shareOfTotal", () => {
  it("arredonda a parte do total (luaulp: Milo j 327 de 2129)", () => {
    expect(shareOfTotal(327, 2129)).toBe(15);
  });
  it("some sem total ou sem plays", () => {
    expect(shareOfTotal(10, null)).toBeNull();
    expect(shareOfTotal(10, 0)).toBeNull();
    expect(shareOfTotal(0, 100)).toBeNull();
  });
  it("fica entre 1% e 100%", () => {
    expect(shareOfTotal(1, 5000)).toBe(1);
    expect(shareOfTotal(120, 100)).toBe(100);
  });
});

describe("genreWordSizes", () => {
  const opts = { base: 100, range: 214, availH: 2000, extraPerRow: 74, wordFactor: 1.02 };
  it("o nº 1 é o maior e o tamanho segue o peso", () => {
    expect(genreWordSizes([100, 58, 34, 30, 22], opts)).toEqual([314, 224, 173, 164, 147]);
  });
  it("diminui tudo na mesma proporção quando não cabe", () => {
    const sizes = genreWordSizes([100, 58, 34, 30, 22], { ...opts, availH: 1460 });
    const used = sizes.reduce((s, x) => s + x * 1.02, 0) + 74 * 5;
    expect(used).toBeLessThanOrEqual(1462);
    expect(sizes[0]).toBeGreaterThan(sizes[4]);
  });
  it("lista vazia", () => {
    expect(genreWordSizes([], opts)).toEqual([]);
  });
});

describe("hoursAndMinutes", () => {
  it("separa horas e minutos", () => {
    expect(hoursAndMinutes(90)).toEqual({ h: 1, m: 30 });
    expect(hoursAndMinutes(45)).toEqual({ h: 0, m: 45 });
    expect(hoursAndMinutes(-3)).toEqual({ h: 0, m: 0 });
  });
});
