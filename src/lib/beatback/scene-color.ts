// Cor de fundo de uma cena do Beatback a partir da cor de uma capa (como o fundo que "pega a cor
// do álbum"). Mantém o matiz da capa, deixa a cor rica (nem lavada nem quase preta) e escolhe
// a tinta do texto pelo contraste. Função pura, com teste em scene-color.test.ts.

import { contrastRatio, hslToRgb, rgbToHex, rgbToHsl, type Rgb } from "@/lib/recap/palettes";

export type SceneColor = {
  /** Fundo da cena. */
  bg: string;
  /** Texto principal (creme claro ou tinta escura, o que tiver mais contraste). */
  ink: string;
  /** True quando o fundo é claro (texto escuro). */
  light: boolean;
};

const LIGHT_INK = "#FFF9F2";
const DARK_INK = "#14110E";

/** Cor da cena para uma capa; sem cor (capa não lida), usa `fallback`. */
export function sceneColorFrom(rgb: Rgb | null, fallback: string): SceneColor {
  const bg = rgb ? richen(rgb) : fallback;
  const light = contrastRatio(DARK_INK, bg) > contrastRatio(LIGHT_INK, bg);
  return { bg, ink: light ? DARK_INK : LIGHT_INK, light };
}

/** Mesmo matiz, saturação firme e luminosidade média-baixa: cor de fundo de pôster. */
function richen(rgb: Rgb): string {
  const { h, s, l } = rgbToHsl(rgb);
  // Capa quase cinza continua neutra (não inventa cor); colorida ganha corpo.
  const sat = s < 0.12 ? s : Math.min(0.82, Math.max(0.45, s));
  const lum = Math.min(0.46, Math.max(0.24, l));
  return rgbToHex(hslToRgb(h, sat, lum));
}

// ---------------------------------------------------------------------------------------------
// Beatback v20: temas das cenas que pegam a cor da capa (seção 2.2). A cena da música usa a capa
// em 3 faixas (escura, clara atrás da capa, escura) e o texto fica sempre nas faixas escuras;
// a do artista, um degradê da cor da foto até o preto. O texto é creme nas duas.
// ---------------------------------------------------------------------------------------------

const CREME = "#FFF6E8";

/** Mesmo matiz, escuro o bastante para o creme passar de 4,5:1 (WCAG AA). */
export function darkBandFrom(rgb: Rgb, start = 0.28): string {
  const { h, s } = rgbToHsl(rgb);
  const sat = s < 0.12 ? s : Math.min(0.7, Math.max(0.35, s));
  for (let l = start; l > 0.04; l -= 0.02) {
    const hex = rgbToHex(hslToRgb(h, sat, l));
    if (contrastRatio(CREME, hex) >= 4.5) return hex;
  }
  return "#0D0D12";
}

/** Tema da música do ano: faixas da capa (escura 0–41%, clara 41–77%, escura). */
export function trackThemeFrom(rgb: Rgb | null, base: SceneThemeLike): SceneThemeLike {
  if (!rgb) return base;
  const dark = darkBandFrom(rgb);
  const light = rgbToHex(rgb);
  return { ...base, flat: dark, ti: dark, bg: `linear-gradient(180deg,${dark} 0 41%,${light} 41% 77%,${dark} 77%)` };
}

/** Tema do artista do ano: degradê da cor da foto até o preto. */
export function artistThemeFrom(rgb: Rgb | null, base: SceneThemeLike): SceneThemeLike {
  if (!rgb) return base;
  const mid = darkBandFrom(rgb, 0.34);
  const deep = darkBandFrom(rgb, 0.16);
  return { ...base, flat: mid, bg: `linear-gradient(172deg,${mid} 0%,${deep} 55%,#0D0D12 100%)` };
}

/** O formato de tema das cenas (igual a SceneTheme de story-themes, sem importar o arquivo). */
export type SceneThemeLike = {
  bg: string;
  ink: string;
  acc: string;
  vin: string;
  tg: string;
  ti: string;
  y26?: string;
  flat?: string;
};
