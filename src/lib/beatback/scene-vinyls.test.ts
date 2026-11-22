import { describe, expect, it } from "vitest";
import { VINYL_FINISHES } from "@/lib/vinyl-color";
import { sceneVinylColors } from "./scene-vinyls";

const BGS = ["#14110E", "#E8A13A", "#0E1424", "#B83E16", "#F4EEE3", "#1E0D14", "#556B2F", "#F4EEE3", "#2B4C7E", "#0E1424", "#14110E"];

describe("sceneVinylColors", () => {
  it("uma cor por cena, sempre das cores de vinil do site", () => {
    const colors = sceneVinylColors(BGS, "rj");
    const allowed = new Set(VINYL_FINISHES.map((f) => f.base));
    expect(colors).toHaveLength(BGS.length);
    for (const c of colors) expect(allowed.has(c)).toBe(true);
  });

  it("cenas vizinhas não repetem a cor", () => {
    const colors = sceneVinylColors(BGS, "rj");
    for (let i = 1; i < colors.length; i++) expect(colors[i]).not.toBe(colors[i - 1]);
  });

  it("é sempre igual para o mesmo usuário", () => {
    expect(sceneVinylColors(BGS, "rj")).toEqual(sceneVinylColors(BGS, "rj"));
  });
});
