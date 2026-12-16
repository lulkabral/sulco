import { describe, expect, it } from "vitest";
import { contrastRatio } from "./palettes";
import { PRESS_PALETTES, bestOn, mixHex, popColor } from "./press-palettes";

describe("cores da Prensagem", () => {
  it("são as 8 do pôster do Beatback, sem o Preto", () => {
    expect(PRESS_PALETTES).toHaveLength(8);
    expect(PRESS_PALETTES.map((p) => p.id)).not.toContain("bb-preto");
    expect(PRESS_PALETTES.map((p) => p.id)).toContain("bb-cobalto");
  });

  it("texto, texto cinza e destaque legíveis no fundo", () => {
    for (const p of PRESS_PALETTES) {
      expect(contrastRatio(p.ink, p.room), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.inkSoft, p.room), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.accent, p.room), p.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p.accentInk, p.accent), p.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("cor viva: a do pôster, ou o destaque", () => {
    expect(popColor(PRESS_PALETTES[0])).toBe(PRESS_PALETTES[0].pop);
    const plain = { ...PRESS_PALETTES[0], pop: undefined };
    expect(popColor(plain)).toBe(plain.accent);
  });

  it("mistura e melhor contraste", () => {
    expect(mixHex("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(bestOn("#000000", ["#111111", "#FFFFFF"])).toBe("#FFFFFF");
  });
});
