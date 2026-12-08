import { describe, expect, it } from "vitest";
import { THEME } from "../theme";
import { contrastRatio, paletteById, paletteFromColor } from "./palettes";
import { AA, DEFAULT_UI_ACCENT, DEFAULT_UI_ACCENT_LIGHT, LIGHT_BACKGROUNDS, uiAccentFor, uiAccentLightFor } from "./ui-accent";

describe("uiAccentFor", () => {
  it("Preto (padrão) usa o destaque do site", () => {
    expect(uiAccentFor(paletteById("preto"))).toEqual(DEFAULT_UI_ACCENT);
  });

  it("paletas escuras levam o destaque delas para a interface", () => {
    for (const id of ["meia-noite", "vinho", "lilas", "esmeralda", "tomate"]) {
      expect(uiAccentFor(paletteById(id))?.accent).toBe(paletteById(id).accent);
    }
  });

  it("paletas claras levam a cor do cartão para a interface com contraste AA", () => {
    for (const id of ["papel", "menta", "ceu", "solar"]) {
      const p = paletteById(id);
      const ui = uiAccentFor(p);
      expect(ui).not.toBeNull();
      expect(ui?.accent).toBe(p.room);
      expect(ui?.ink).toBe(p.ink);
      for (const bg of [THEME.room, THEME.card, THEME.card2]) {
        expect(contrastRatio(ui!.accent, bg)).toBeGreaterThanOrEqual(AA);
      }
      expect(contrastRatio(ui!.ink, ui!.accent)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(ui!.ink, ui!.hover)).toBeGreaterThanOrEqual(AA);
    }
  });

  it("paleta sem contraste suficiente volta ao âmbar (null)", () => {
    const darkLowContrast = { ...paletteById("preto"), id: "custom", room: "#1B1714", accent: "#3A322C" };
    expect(uiAccentFor(darkLowContrast)).toBeNull();
  });

  it("o que for aceito sempre passa no AA, inclusive cores tiradas de capas", () => {
    const colors = [];
    for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) colors.push({ r, g, b });
    for (const c of colors) {
      const ui = uiAccentFor(paletteFromColor(c));
      if (!ui) continue;
      for (const bg of [THEME.room, THEME.card, THEME.card2]) expect(contrastRatio(ui.accent, bg)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(ui.ink, ui.accent)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(ui.ink, ui.hover)).toBeGreaterThanOrEqual(AA);
    }
  });
});

describe("uiAccentLightFor", () => {
  it("Preto usa o âmbar escuro do modo claro", () => {
    expect(uiAccentLightFor(paletteById("preto"))).toEqual(DEFAULT_UI_ACCENT_LIGHT);
  });

  it("toda cor, de paleta ou de capa, fica legível no papel", () => {
    const palettes = ["meia-noite", "vinho", "lilas", "esmeralda", "papel", "tomate", "menta", "ceu", "solar"].map(paletteById);
    for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) palettes.push(paletteFromColor({ r, g, b }));
    for (const p of palettes) {
      const ui = uiAccentLightFor(p);
      for (const bg of LIGHT_BACKGROUNDS) expect(contrastRatio(ui.accent, bg)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(ui.ink, ui.accent)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(ui.ink, ui.hover)).toBeGreaterThanOrEqual(AA);
    }
  });

  it("o padrão do modo claro passa no AA", () => {
    for (const bg of LIGHT_BACKGROUNDS) expect(contrastRatio(DEFAULT_UI_ACCENT_LIGHT.accent, bg)).toBeGreaterThanOrEqual(AA);
  });
});
