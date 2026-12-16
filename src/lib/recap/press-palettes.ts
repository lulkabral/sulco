// As 8 cores do pôster do Beatback (POSTER_THEMES, sem o Preto, que o recap já tem), no formato
// das paletas do recap. Valem em todo o site (Recap e Tops), desde 16/12/2026. Funções puras, com teste.

import { BB } from "@/lib/beatback/story-themes";
import { POSTER_THEMES } from "@/lib/beatback/poster";
import { contrastRatio, hexToRgb, PALETTES as RECAP_PALETTES, paletteById, rgbToHex, type Palette } from "./palettes";

/** Mistura duas cores (0 = só `a`, 1 = só `b`). */
export function mixHex(a: string, b: string, amount: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const m = (p: number, q: number) => Math.round(p + (q - p) * amount);
  return rgbToHex({ r: m(x.r, y.r), g: m(x.g, y.g), b: m(x.b, y.b) });
}

/** Das cores dadas, a que mais contrasta com o fundo. */
export function bestOn(bg: string, options: readonly string[]): string {
  return options.reduce((best, c) => (contrastRatio(c, bg) > contrastRatio(best, bg) ? c : best));
}

/** Texto cinza: o texto misturado com o fundo, sem passar do contraste 4,5 (volta até caber). */
function softInk(ink: string, bg: string, amount: number): string {
  for (let a = amount; a > 0; a -= 0.02) {
    const c = mixHex(ink, bg, a);
    if (contrastRatio(c, bg) >= 4.5) return c;
  }
  return ink;
}

/**
 * Destaque para texto pequeno: a cor do pôster puxada para a cor do texto até o contraste 4,5
 * (no Cobalto, o âmbar fica mais claro; no Creme, o tomate mais fechado).
 */
function textAccent(acc: string, ink: string, bg: string): string {
  for (let a = 0; a <= 1; a += 0.04) {
    const c = mixHex(acc, ink, a);
    if (contrastRatio(c, bg) >= 4.5) return c;
  }
  return ink;
}

/** Prefixo dos ids: não se confundem com as paletas do recap (lá também há "tomate" e "lilas"). */
export const PRESS_PREFIX = "bb-";

export const PRESS_PALETTES: readonly Palette[] = POSTER_THEMES.filter((t) => t.id !== "preto").map((t) => {
  const accent = textAccent(t.acc, t.ink, t.bg);
  return {
    id: `${PRESS_PREFIX}${t.id}`,
    name: t.id,
    room: t.bg,
    card: mixHex(t.bg, t.ink, 0.08),
    card2: mixHex(t.bg, t.ink, 0.14),
    line: mixHex(t.bg, t.ink, 0.22),
    ink: t.ink,
    inkSoft: softInk(t.ink, t.bg, 0.22),
    inkFaint: softInk(t.ink, t.bg, 0.36),
    accent,
    accentInk: bestOn(accent, [t.bg, t.ink, BB.creme, BB.preto]),
    pop: t.dot,
  };
});

/** Cor viva da Prensagem (o ponto do período, o adesivo): a do pôster, ou o destaque da paleta. */
export function popColor(p: Palette): string {
  return p.pop ?? p.accent;
}

/** Paleta pelo id, entre as do recap e as da Prensagem (id desconhecido: a primeira, Preto). */
export function anyPaletteById(id: string): Palette {
  return PRESS_PALETTES.find((p) => p.id === id) ?? paletteById(id);
}

/** Todas as cores do site (Recap e Tops): as do recap e as 8 do Beatback. */
export const ALL_PALETTES: readonly Palette[] = [...RECAP_PALETTES, ...PRESS_PALETTES];
