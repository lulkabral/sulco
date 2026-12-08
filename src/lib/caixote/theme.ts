// Cores da imagem do Caixote: fundo liso (paletas do recap), cor da 1ª capa ou imagem da pessoa.
// Funções puras, com teste em theme.test.ts.

import { contrastRatio, dominantColor, paletteById, paletteFromColor, type Palette } from "@/lib/recap/palettes";

/** Quanto escurecer a imagem de fundo (camada preta por cima). */
export const IMAGE_DIMS = [0, 0.3, 0.5, 0.7] as const;
export type ImageDim = (typeof IMAGE_DIMS)[number];
/** Desfoque da imagem de fundo: nenhum, um pouco, bastante. */
export const IMAGE_BLURS = [0, 1, 2] as const;
export type ImageBlur = (typeof IMAGE_BLURS)[number];

/**
 * Paletas oferecidas no Caixote: o Preto (só do Caixote, como o fundo do Topster) e as do recap,
 * sem o Âmbar (a pedido do dono, 08/12/2026).
 */
export const CAIXOTE_PALETTE_IDS = [
  "preto",
  "papel",
  "meia-noite",
  "vinho",
  "lilas",
  "esmeralda",
  "tomate",
  "menta",
  "ceu",
  "solar",
] as const;

export type CaixoteBackground =
  | { kind: "palette"; paletteId: string }
  | { kind: "cover" }
  | { kind: "image"; dim: ImageDim; blur: ImageBlur };

export const DEFAULT_BACKGROUND: CaixoteBackground = { kind: "palette", paletteId: "preto" };

export type CaixoteTheme = {
  background: string;
  ink: string;
  soft: string;
  accent: string;
  /** Espaço vazio e disco sem capa: a cor do texto bem apagada. */
  empty: string;
};

/** "#RRGGBB" + transparência (0 a 1) em "#RRGGBBAA". */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex.slice(0, 7)}${a}`.toUpperCase();
}

export function themeFromPalette(p: Palette): CaixoteTheme {
  return { background: p.room, ink: p.ink, soft: p.inkSoft, accent: p.accent, empty: withAlpha(p.ink, 0.08) };
}

/** Preto: fundo preto puro, texto branco e números em cinza (sem cor de destaque). */
export const BLACK_THEME: CaixoteTheme = {
  background: "#000000",
  ink: "#FFFFFF",
  soft: "#B8B8B8",
  accent: "#8F8F8F",
  empty: withAlpha("#FFFFFF", 0.1),
};

/** Tema de uma paleta pelo id (o Preto é do Caixote; id desconhecido cai na 1ª paleta do recap). */
export function paletteTheme(id: string): CaixoteTheme {
  return id === "preto" ? BLACK_THEME : themeFromPalette(paletteById(id));
}

/** Tema tingido pela cor dominante da capa (pixels RGBA, como `getImageData`). */
export function coverTheme(pixels: ArrayLike<number>): CaixoteTheme {
  return themeFromPalette(paletteFromColor(dominantColor(pixels)));
}

/** Texto escuro, para imagem clara. */
export const IMAGE_LIGHT_THEME: CaixoteTheme = {
  background: "#E9E2D6",
  ink: "#191512",
  soft: "#3E362F",
  accent: "#8A3A12",
  empty: withAlpha("#191512", 0.1),
};
/** Texto claro, para imagem escura (ou escurecida). */
export const IMAGE_DARK_THEME: CaixoteTheme = {
  background: "#141414",
  ink: "#FBF7F1",
  soft: "#E2DBD0",
  accent: "#F2B04E",
  empty: withAlpha("#FBF7F1", 0.12),
};

/** Claridade média dos pixels (0 = preto, 1 = branco), como o olho vê. */
export function averageLuminance(pixels: ArrayLike<number>): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    sum += (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) / 255;
    n++;
  }
  return n === 0 ? 0 : sum / n;
}

/** Acima disso (depois de escurecer), a imagem é clara e pede texto escuro. */
export const LIGHT_IMAGE_THRESHOLD = 0.58;

/** Texto claro ou escuro conforme a claridade da imagem já escurecida. */
export function imageTheme(luminance: number, dim: ImageDim): CaixoteTheme {
  return luminance * (1 - dim) > LIGHT_IMAGE_THRESHOLD ? IMAGE_LIGHT_THEME : IMAGE_DARK_THEME;
}

/** Contraste mínimo entre o texto e o fundo de cada tema liso (para o teste). */
export function themeContrast(t: CaixoteTheme): number {
  return Math.min(contrastRatio(t.ink, t.background), contrastRatio(t.soft, t.background));
}
