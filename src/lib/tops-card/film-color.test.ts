import { describe, expect, it } from "vitest";
import { ALL_PALETTES } from "@/lib/recap/press-palettes";
import { contrastRatio } from "@/lib/recap/palettes";
import { filmColor } from "./stories";

describe("filmColor", () => {
  it("a tira de filme aparece no fundo de todas as paletas", () => {
    for (const p of ALL_PALETTES) {
      expect(contrastRatio(filmColor(p), p.room), p.id).toBeGreaterThanOrEqual(1.35);
    }
  });
});
