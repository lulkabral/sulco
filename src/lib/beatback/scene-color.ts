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
