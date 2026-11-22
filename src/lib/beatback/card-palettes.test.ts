import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/recap/palettes";
import { cardPalette } from "./card-palettes";

describe("cardPalette", () => {
  it("cada cartão usa a cor da cena dos Stories", () => {
    expect(cardPalette("stack", null).room).toBe("#B83E16");
    expect(cardPalette("quarters", null).id).toBe("meia-noite");
    expect(cardPalette("dna", null).id).toBe("vinho");
    expect(cardPalette("backsleeve", null).id).toBe("ambar");
  });

  it("Vinil do Ano pega a cor da capa, com texto legível", () => {
    const p = cardPalette("pressing", { r: 40, g: 90, b: 200 });
    expect(p.room).not.toBe("#14110E");
    expect(contrastRatio(p.ink, p.room)).toBeGreaterThanOrEqual(4.5);
  });

  it("sem cor da capa, o Vinil do Ano fica na sala escura", () => {
    expect(cardPalette("pressing", null).room).toBe("#14110E");
  });
});
