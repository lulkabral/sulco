// Tipos dos cards compartilháveis da aba Tops e o rodapé comum ("dados: Last.fm", endereço e
// logo). O desenho de cada card fica em stories.ts (Stories e Quadrado).

import type { Locale } from "@/i18n/config";
import type { Palette } from "@/lib/recap/palettes";
import { text, type Ctx } from "@/lib/recap/helpers";
import type { MastheadLayout } from "./layout";
import type { TopsCardCount, TopsCardFormat, TopsCardKind } from "./prefs";

/** Cor âmbar do disco do logo. */
const AMBER = "#E8A13A";
const DARK_ON_AMBER = "#0E1613";

export type TopsCardItem = {
  rank: number;
  name: string;
  /** Artista (para músicas e álbuns). */
  detail?: string;
  playcount: number;
  image: HTMLImageElement | null;
};

export type TopsCardGenre = {
  name: string;
  weight: number;
  artists: string[];
  /** Fotos dos artistas contribuintes (até 3). */
  artistImages: (HTMLImageElement | null)[];
};

export type TopsCardData = {
  username: string;
  periodLabel: string;
  items: TopsCardItem[];
  genres: TopsCardGenre[];
  siteHost: string;
  /** Porcentagem das reproduções do artista #01 que vieram do disco #01 (card de Álbuns). */
  albumArtistSharePct?: number | null;
  /** Total de scrobbles do período ("15% de tudo que você ouviu", Stories de Artistas). */
  periodTotal?: number | null;
  /** Duração da música nº 01 em segundos (tempo ouvindo, Stories de Músicas). */
  topDurationSec?: number | null;
};

export type TopsCardOptions = {
  kind: TopsCardKind;
  format: TopsCardFormat;
  count: TopsCardCount;
  palette: Palette;
  showNumbers: boolean;
  showUsername: boolean;
  /** Cor do vinil colorido no card de Álbuns, ou null para o disco preto clássico. */
  vinylColor?: string | null;
  font: string;
  lang: Locale;
  scale?: number;
};

export function drawFooter(ctx: Ctx, m: MastheadLayout, d: TopsCardData, o: TopsCardOptions) {
  const f = o.font;
  const p = o.palette;
  const stories = o.format === "stories";
  const rightEdge = m.margin + m.inner;
  const centerY = m.footerTop + m.footerH / 2;
  const metaSize = stories ? 28 : 22;

  text(ctx, "dados: Last.fm", m.margin, centerY + Math.round(metaSize * 0.36), {
    font: `500 ${metaSize}px ${f}`,
    color: p.inkSoft,
  });

  const wordSize = stories ? 62 : 48;
  const wordSpacing = -wordSize * 0.04;
  ctx.save();
  ctx.font = `700 ${wordSize}px ${f}`;
  ctx.letterSpacing = `${wordSpacing}px`;
  const wordW = ctx.measureText("ulco").width;
  ctx.letterSpacing = "0px";
  ctx.restore();

  const discDia = stories ? 60 : 46;
  const discR = discDia / 2;
  const wordX = rightEdge - wordW;
  const discCx = wordX - 2 - discR;
  const discCy = centerY;

  ctx.save();
  ctx.beginPath();
  ctx.arc(discCx, discCy, discR, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(discCx, discCy, discR - 2.2, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = stories ? 5 : 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(discCx, discCy, discR - (stories ? 9 : 7), 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(14,22,19,0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const sSize = stories ? 46 : 36;
  text(ctx, "s", discCx, discCy + Math.round(sSize * 0.3), {
    font: `700 ${sSize}px ${f}`,
    color: DARK_ON_AMBER,
    align: "center",
  });
  ctx.restore();

  text(ctx, "ulco", wordX, centerY + Math.round(wordSize * 0.29), {
    font: `700 ${wordSize}px ${f}`,
    color: p.ink,
    spacing: wordSpacing,
  });

  const urlRight = discCx - discR - (stories ? 28 : 20);
  text(ctx, d.siteHost, urlRight, centerY + Math.round(metaSize * 0.36), {
    font: `500 ${metaSize}px ${f}`,
    color: p.inkSoft,
    align: "right",
    maxWidth: m.inner * 0.45,
  });
}
