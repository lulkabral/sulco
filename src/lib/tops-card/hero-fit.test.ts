import { describe, expect, it } from "vitest";
import { heroTitleHeight, maxHeroNameSize } from "./hero-fit";

describe("tops-card/hero-fit", () => {
  it("mede a altura do nome com uma ou mais linhas", () => {
    expect(heroTitleHeight(100, 1, 1.02, 0.98)).toBe(102);
    expect(heroTitleHeight(100, 2, 1.02, 0.98)).toBe(200);
  });

  it("Top Artistas em Stories (Top 5): nome em 2 linhas com reproduções cabe na altura reservada", () => {
    // Layout: altura 360; selo 52 + espaço 24 + reproduções 20 + 42 = 138 sobram 222 para o nome.
    const avail = 360 - 52 - 24 - (20 + 42);
    const px = maxHeroNameSize(avail, 2, 1.02, 0.98);
    expect(heroTitleHeight(px, 2, 1.02, 0.98)).toBeLessThanOrEqual(avail);
    expect(heroTitleHeight(px + 1, 2, 1.02, 0.98)).toBeGreaterThan(avail);
    // O tamanho máximo (148 px) passaria da altura: era o caso que cobria o divisor.
    expect(heroTitleHeight(148, 2, 1.02, 0.98)).toBeGreaterThan(avail);
  });

  it("não fica abaixo do piso quando quase não há espaço", () => {
    expect(maxHeroNameSize(10, 3, 1.04, 1.08)).toBe(20);
  });
});
