import { describe, expect, it } from "vitest";
import { contrastRatio, PALETTES } from "@/lib/recap/palettes";
import { GENRE_CARD_COLORS, genreCardColor, mixHex } from "./genre-colors";

describe("mixHex", () => {
  it("mistura nas pontas e no meio", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});

describe("genreCardColor", () => {
  it("mantém a cor quando já dá para ler (laranja no preto)", () => {
    expect(genreCardColor(0, "#000000", "#FFFFFF")).toBe(GENRE_CARD_COLORS[0]);
  });

  it("tem contraste 4,5 em todas as paletas e posições", () => {
    for (const p of PALETTES) {
      for (let i = 0; i < 5; i++) {
        expect(contrastRatio(genreCardColor(i, p.room, p.ink), p.room)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("cores diferentes para gêneros diferentes no Papel", () => {
    const p = PALETTES.find((x) => x.id === "papel")!;
    const set = new Set([0, 1, 2, 3, 4].map((i) => genreCardColor(i, p.room, p.ink)));
    expect(set.size).toBe(5);
  });
});
