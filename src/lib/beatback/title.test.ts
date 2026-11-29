import { describe, expect, it } from "vitest";
import { giantFit, splitTitleAccent } from "./title";

describe("beatback/title", () => {
  it("separa o ponto final do título", () => {
    expect(splitTitleAccent("Seu ano.")).toEqual(["Seu ano", "."]);
    expect(splitTitleAccent("Quem foi?")).toEqual(["Quem foi", "?"]);
    expect(splitTitleAccent("Sem ponto")).toEqual(["Sem ponto", null]);
  });

  it("mantém o tamanho cheio para números curtos e reduz números longos para não tocar a borda", () => {
    expect(giantFit("2.638", 31)).toBe(31);
    expect(giantFit("84.972", 31)).toBeLessThan(28);
    expect(giantFit("125.430", 31)).toBeLessThan(giantFit("84.972", 31));
    expect(giantFit("1.234.567", 22)).toBeLessThan(20);
  });
});
