import { describe, expect, it } from "vitest";
import { buildSplatterGeometry } from "./vinyl-splatter";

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
});
