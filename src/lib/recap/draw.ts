import type { Locale } from "@/i18n/config";
// Imagem do recap no formato story (1080 x 1920). Cada formato fica num arquivo em
// ./layouts; este arquivo só define os dados comuns e escolhe qual desenhar.

import { drawClassic } from "./layouts/classic";
import { drawLineup } from "./layouts/lineup";
import { drawMosaic } from "./layouts/mosaic";
import { drawPress } from "./layouts/press";
import { drawTurntable } from "./layouts/turntable";
import { H, W } from "./helpers";
import type { NumbersMode } from "./numbers";
import type { Palette } from "./palettes";

/**
 * A imagem é desenhada no layout de 1080 x 1920 e exportada em 1,5x (1620 x 2880): mais nítida
 * no zoom e no arquivo baixado, sem exagerar no peso (o 2x pareceu demais ao dono, 20/11/2026).
 * O desenho não muda, só a escala.
 */
export const RECAP_SCALE = 1.5;
/** Tamanho final, em pixels, da imagem exportada. */
export const RECAP_WIDTH = W * RECAP_SCALE;
export const RECAP_HEIGHT = H * RECAP_SCALE;

export const RECAP_LAYOUTS = [
  { id: "toca-discos", name: "Toca-discos" },
  { id: "mosaico", name: "Mosaico" },
  { id: "lineup", name: "Lineup" },
  { id: "classico", name: "Clássico" },
  { id: "prensagem", name: "Prensagem" },
] as const;
export type RecapLayoutId = (typeof RECAP_LAYOUTS)[number]["id"];
export const DEFAULT_LAYOUT: RecapLayoutId = "toca-discos";

export function isLayoutId(value: unknown): value is RecapLayoutId {
  return RECAP_LAYOUTS.some((l) => l.id === value);
}

export type RecapListItem = {
  name: string;
  /** Artista, para músicas e álbuns. */
  artist?: string;
  playcount: number;
};

export type RecapData = {
  username: string;
  /** Ex.: "Outubro de 2026", "Últimos 30 dias", "Todo o tempo". */
  title: string;
  /** Ex.: "1 – 31 out 2026" ou "desde março de 2019". */
  dateText: string;
  /** O título já diz as datas (mês, ano, dias livres)? Aí o Toca-discos não repete as datas. */
  dateInTitle?: boolean;
  /** Rótulo curtinho do período, para o bloco do mosaico (ex.: "OUT 26", "7 DIAS"). */
  shortTag: string;
  /** Total de scrobbles do período (só aparece com "mostrar scrobbles"). */
  total: number;
  /** Minutos ouvidos, estimados (src/lib/minutes.ts); null enquanto não calculados. */
  minutes: number | null;
  /** Ex.: "O álbum do mês", "O álbum da sua vida". */
  albumHeading: string;
  /** Até 15 (o Lineup usa todos; os outros, 5). */
  artists: RecapListItem[];
  tracks: RecapListItem[];
  /** Até 9 álbuns; `covers[i]` é a capa de `albums[i]` (null se não houver). */
  albums: RecapListItem[];
  covers: (HTMLImageElement | null)[];
  /** Top gêneros. undefined = ainda calculando; null = não deu para calcular; [] = artistas sem tags. */
  genres: string[] | null | undefined;
  /** Palavra do período na Prensagem ("30 dias", "setembro", "2025"). */
  pressWord?: string;
  /** Semente do vinil manchado da Prensagem (usuário e período): o mesmo desenho a cada vez. */
  seed?: string;
  /** Quantos artistas, álbuns e músicas diferentes no período (null/ausente = sem a conta, ex.: ano pelos gráficos). */
  counts?: RecapCounts | null;
};

export const PRESS_STYLES = ["press", "seal"] as const;
export type PressStyle = (typeof PRESS_STYLES)[number];

export type RecapCounts = { artists: number; albums: number; tracks: number };

export type RecapOptions = {
  layout: RecapLayoutId;
  palette: Palette;
  /** Números na imagem (src/lib/recap/numbers.ts). Padrão "none": lembrar, não medir. */
  numbers: NumbersMode;
  /** Pôster da Prensagem: o disco ao lado ("press", padrão) ou bem grande vindo de cima ("seal"). */
  pressStyle?: PressStyle;
  /** Cor opcional do vinil no formato Toca-discos (null/ausente = vinil preto clássico). */
  vinylColor?: string | null;
  /** Família da fonte (DM Sans), já carregada. */
  font: string;
  /** Língua do texto desenhado ("Na sua cabeça" / "In your head"...). */
  lang: Locale;
  /** Mostrar o @ do Last.fm na imagem (desligado: "RECAP", "sulco apresenta"...). Padrão: ligado. */
  showUsername?: boolean;
  /** Escala do desenho (padrão RECAP_SCALE). O palco da página inicial usa 1 (só exemplo, mais leve). */
  scale?: number;
};

const DRAW: Record<RecapLayoutId, (ctx: CanvasRenderingContext2D, d: RecapData, o: RecapOptions) => void> = {
  classico: drawClassic,
  "toca-discos": drawTurntable,
  mosaico: drawMosaic,
  lineup: drawLineup,
  prensagem: drawPress,
};

export function drawRecap(canvas: HTMLCanvasElement, data: RecapData, options: RecapOptions): void {
  const scale = options.scale ?? RECAP_SCALE;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Todo o desenho segue no layout de 1080 x 1920; a escala só multiplica os pixels.
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = options.palette.room;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  DRAW[options.layout](ctx, data, options);
}
