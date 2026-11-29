import { describe, expect, it } from "vitest";
import {
  buildSplatterGeometry,
  chooseVinylPattern,
  drawPressedVinyl,
  enhanceVinylColors,
  VINYL_PATTERNS,
  yearVinylRecipe,
} from "./vinyl-splatter";

function mockCanvasCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => {} };
  return new Proxy(
    {},
    {
      get: (_t, k) => {
        if (k === "createRadialGradient" || k === "createConicGradient") return () => grad;
        return typeof k === "string" && /^[a-z]/.test(k) ? () => {} : undefined;
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
}

describe("beatback/vinyl-splatter", () => {
  it("gera geometria 100% determinística para o mesmo seed e paleta", () => {
    const swatches = ["#E8A13A", "#B83E16", "#3D84FF"];
    const a = buildSplatterGeometry("luaulp", swatches);
    const b = buildSplatterGeometry("luaulp", swatches);
    const c = buildSplatterGeometry("outro_user", swatches);

    expect(a).toEqual(b);
    expect(a.rays).toHaveLength(34);
    expect(a.specks).toHaveLength(42);
    expect(a.baseColor).toBe("#E8A13A");
    expect(a.rays[0]).not.toEqual(c.rays[0]);
  });

  it("usa cores reserva quando a paleta chega vazia", () => {
    const empty = buildSplatterGeometry("novo", []);
    expect(empty.baseColor).toBe("#E8A13A");
    expect(empty.rays.every((r) => r.color.startsWith("#"))).toBe(true);
  });

  it("curadoria editorial devolve exatamente 3 tons harmônicos e determinísticos (mesmo para capas P&B ou caóticas)", () => {
    const chaotic = enhanceVinylColors(["#f5e427", "#7d2ae8", "#593b1a", "#25c7e8", "#ff7733"], "9564");
    const chaoticAgain = enhanceVinylColors(["#f5e427", "#7d2ae8", "#593b1a", "#25c7e8", "#ff7733"], "9564");
    expect(chaotic).toEqual(chaoticAgain);
    expect(chaotic).toHaveLength(3);
    expect(chaotic.every((c) => /^#[0-9a-f]{6}$/i.test(c))).toBe(true);

    const mono = enhanceVinylColors(["#222222", "#888888", "#ffffff"], "1115");
    expect(mono).toHaveLength(3);
    expect(mono.every((c) => /^#[0-9a-f]{6}$/i.test(c))).toBe(true);
  });

  it("escolhe deterministicamente entre os 6 padrões colecionadores e desenha todos sem erro", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) seen.add(chooseVinylPattern(String(1000 + i)));
    expect(seen.size).toBe(VINYL_PATTERNS.length);

    const ctx = mockCanvasCtx();
    for (const pattern of VINYL_PATTERNS) {
      const recipe = { ...yearVinylRecipe(["#b91c32", "#1e50e2"], "4242"), pattern };
      expect(() => drawPressedVinyl(ctx, 200, 200, 198, recipe)).not.toThrow();
    }
  });
});
