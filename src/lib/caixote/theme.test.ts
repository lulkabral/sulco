import { describe, expect, it } from "vitest";
import {
  BLACK_THEME,
  CAIXOTE_PALETTE_IDS,
  DEFAULT_BACKGROUND,
  IMAGE_DARK_THEME,
  IMAGE_LIGHT_THEME,
  averageLuminance,
  coverTheme,
  imageTheme,
  paletteTheme,
  themeContrast,
  withAlpha,
} from "./theme";
import { PALETTES } from "@/lib/recap/palettes";

const solid = (r: number, g: number, b: number, n = 16) => Array.from({ length: n }, () => [r, g, b, 255]).flat();

describe("withAlpha", () => {
  it("junta a transparência ao hex", () => {
    expect(withAlpha("#191512", 0.08)).toBe("#19151214");
    expect(withAlpha("#ffffff", 1)).toBe("#FFFFFFFF");
    expect(withAlpha("#000000", 2)).toBe("#000000FF");
  });
});

describe("paletas do Caixote", () => {
  it("o Preto vem primeiro, é o padrão, e as outras existem nas paletas do recap (sem o Âmbar)", () => {
    expect(CAIXOTE_PALETTE_IDS[0]).toBe("preto");
    expect(DEFAULT_BACKGROUND).toEqual({ kind: "palette", paletteId: "preto" });
    expect(paletteTheme("preto")).toBe(BLACK_THEME);
    expect(BLACK_THEME.background).toBe("#000000");
    expect(CAIXOTE_PALETTE_IDS).not.toContain("ambar");
    const ids = new Set(PALETTES.map((p) => p.id));
    for (const id of CAIXOTE_PALETTE_IDS.slice(1)) expect(ids.has(id)).toBe(true);
  });
  it.each(CAIXOTE_PALETTE_IDS)("%s: nomes legíveis (contraste 4,5)", (id) => {
    expect(themeContrast(paletteTheme(id))).toBeGreaterThanOrEqual(4.5);
  });
  it("cor da capa: tema escuro tingido e legível", () => {
    const t = coverTheme(solid(200, 40, 40));
    expect(themeContrast(t)).toBeGreaterThanOrEqual(4.5);
  });
  it("temas de imagem legíveis sobre o próprio fundo", () => {
    expect(themeContrast(IMAGE_LIGHT_THEME)).toBeGreaterThanOrEqual(4.5);
    expect(themeContrast(IMAGE_DARK_THEME)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("imageTheme", () => {
  it("mede a claridade", () => {
    expect(averageLuminance(solid(255, 255, 255))).toBeCloseTo(1, 6);
    expect(averageLuminance(solid(0, 0, 0))).toBe(0);
    expect(averageLuminance([])).toBe(0);
  });
  it("imagem clara sem escurecer: texto escuro; escurecida: texto claro", () => {
    expect(imageTheme(0.9, 0)).toBe(IMAGE_LIGHT_THEME);
    expect(imageTheme(0.9, 0.5)).toBe(IMAGE_DARK_THEME);
    expect(imageTheme(0.2, 0)).toBe(IMAGE_DARK_THEME);
  });
});
