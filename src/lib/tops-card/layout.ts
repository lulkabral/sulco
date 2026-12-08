// Medidas dos cards da aba Tops: tamanho de cada formato e o retângulo do rodapé.
// O desenho de cada card fica em stories.ts.

import type { TopsCardFormat } from "./prefs";

export const TOPS_SCALE = 2;
export const TOPS_WIDTH = 1080;
export const TOPS_HEIGHT_STORIES = 1920;
export const TOPS_HEIGHT_SQUARE = 1080;

export type MastheadLayout = {
  width: number;
  height: number;
  margin: number;
  inner: number;
  headTop: number;
  metaY: number;
  ruleY: number;
  titleTop: number;
  titleY: number;
  titleSize: number;
  periodY: number;
  periodH: number;
  contentTop: number;
  contentBottom: number;
  footerTop: number;
  footerH: number;
};

export function topsDimensions(format: TopsCardFormat) {
  const height = format === "stories" ? TOPS_HEIGHT_STORIES : TOPS_HEIGHT_SQUARE;
  return {
    width: TOPS_WIDTH,
    height,
    exportWidth: TOPS_WIDTH * TOPS_SCALE,
    exportHeight: height * TOPS_SCALE,
  };
}
