import { describe, expect, it } from "vitest";
import { artistThemeFrom, darkBandFrom, trackThemeFrom } from "./scene-color";
import { contrastRatio } from "@/lib/recap/palettes";
import { guessOptions, lineupFit, oneInEvery, topTitleFit } from "./side-b";
import { SCENE_THEMES } from "./story-themes";

describe("guessOptions", () => {
  const top = ["Green Day", "The Offspring", "Five", "Jack Black", "Roxette"];
  it("tem o nº 1 e dois outros do top 5, sem repetir", () => {
    const o = guessOptions(top, "ana")!;
    expect(o).toHaveLength(3);
    expect(o).toContain("Green Day");
    expect(new Set(o).size).toBe(3);
    for (const x of o) expect(top).toContain(x);
  });
  it("é estável pela semente e muda entre pessoas", () => {
    expect(guessOptions(top, "ana")).toEqual(guessOptions(top, "ana"));
    const all = new Set(["a", "b", "c", "d", "e", "f"].map((s) => guessOptions(top, s)!.join()));
    expect(all.size).toBeGreaterThan(1);
  });
  it("menos de 3 artistas: sem palpite", () => {
    expect(guessOptions(top.slice(0, 2), "x")).toBeNull();
  });
});

describe("topTitleFit", () => {
  it("título curto grande em 2 linhas; longo menor em 3", () => {
    expect(topTitleFit("Kryptonite")).toEqual({ size: 7, lines: 2 });
    expect(topTitleFit("Do Velho ao Novo, para Sempre Airão (2026)")).toEqual({ size: 5, lines: 3 });
  });
});

describe("lineupFit e oneInEvery", () => {
  it("o nome curto fica no máximo e o longo encolhe", () => {
    expect(lineupFit("Five", 66, 9)).toBe(9);
    expect(lineupFit("Rage Against the Machine", 66, 9)).toBeCloseTo(4.3, 1);
  });
  it("de cada N músicas, uma", () => {
    expect(oneInEvery(269, 2638)).toBe(10);
    expect(oneInEvery(0, 100)).toBeNull();
    expect(oneInEvery(90, 100)).toBe(1);
  });
});

describe("temas da capa", () => {
  const creme = "#FFF6E8";
  it("a faixa escura passa de 4,5:1 com o creme, até em capa clara", () => {
    for (const rgb of [{ r: 207, g: 214, b: 222 }, { r: 255, g: 230, b: 0 }, { r: 20, g: 20, b: 20 }]) {
      expect(contrastRatio(creme, darkBandFrom(rgb))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("sem cor, mantém o tema de exemplo; com cor, faixas e degradê", () => {
    expect(trackThemeFrom(null, SCENE_THEMES.track)).toBe(SCENE_THEMES.track);
    const t = trackThemeFrom({ r: 207, g: 214, b: 222 }, SCENE_THEMES.track);
    expect(t.bg).toMatch(/^linear-gradient\(180deg,#[0-9a-f]{6} 0 41%,#cfd6de 41% 77%/i);
    expect(artistThemeFrom({ r: 217, g: 201, b: 74 }, SCENE_THEMES.artist).bg).toMatch(/172deg/);
  });
});

import { cleanTitle } from "./side-b";
describe("cleanTitle", () => {
  it("tira participações e remaster", () => {
    expect(cleanTitle("Song (feat. X)")).toBe("Song");
    expect(cleanTitle("Song [with Y]")).toBe("Song");
    expect(cleanTitle("Song - 2004 Remaster")).toBe("Song");
    expect(cleanTitle("Kryptonite")).toBe("Kryptonite");
    expect(cleanTitle('I Feel Alive (from "A Minecraft Movie")')).toBe("I Feel Alive");
    expect(cleanTitle("From the Start")).toBe("From the Start");
  });
});
