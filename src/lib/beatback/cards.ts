// Fábrica de cartões 9:16 (1620 x 2880 px) do Beatback 2026 e do Set B2B em Canvas 2D.
// Tudo desenhado no navegador sobre o layout lógico de 1080 x 1920 em escala 1,5x,
// seguindo exatamente a identidade "Loja de discos viva" e o logo novo do sulco.

import { BEATBACK_DICTS } from "@/i18n/beatback";
import type { Locale } from "@/i18n/config";
import type { QuarterId } from "./dates";
import type { B2BData, BeatbackData } from "./loader";
import type { YearPaletteProfile } from "./stats";
import { drawBeatbackVinyl, type VinylStyle } from "./vinyl-splatter";
import { formatNumber, formatPlays } from "@/lib/format";
import { RECAP_SCALE } from "@/lib/recap/draw";
import {
  card,
  cover,
  eyebrow,
  fitFontSize,
  footer,
  H,
  hexAlpha,
  INNER,
  lines,
  M,
  roundRect,
  text,
  W,
  type Ctx,
} from "@/lib/recap/helpers";
import { hexToRgb, PALETTES, type Palette } from "@/lib/recap/palettes";
import { pickVinylFinish, sampleCoverRgb } from "@/lib/vinyl-color";
import { drawPosterCard } from "./poster-cards";
import { cardPalette } from "./card-palettes";

export const BEATBACK_CARDS = ["backsleeve", "stack", "pressing", "quarters", "dna", "genres"] as const;
export type BeatbackCardId = (typeof BEATBACK_CARDS)[number];

export const BEATBACK_CARD_WIDTH = W * RECAP_SCALE;
export const BEATBACK_CARD_HEIGHT = H * RECAP_SCALE;

/**
 * Paleta do cartão sendo desenhado: cada cartão tem a cor da sua cena nos Stories
 * (card-palettes.ts). Trocada no começo de drawBeatbackCard / drawB2BCard.
 */
let PALETTE: Palette = PALETTES[0];
const TERRA = "#B83E16";
const SITE_HOST = "sulcofm.com.br";

function slugPart(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, "").slice(0, 24) || "sulco";
}

/** Nome de arquivo limpo para baixar qualquer cartão do Beatback 2026. */
export function beatbackFilename(username: string, cardId: BeatbackCardId, year = 2026): string {
  return `sulco-beatback-${year}-${cardId}-${slugPart(username)}.png`;
}

/** Nome de arquivo limpo para baixar o cartão do Set B2B 2026. */
export function b2bFilename(userA: string, userB: string, year = 2026): string {
  return `sulco-b2b-${year}-${slugPart(userA)}-${slugPart(userB)}.png`;
}

function drawPill(
  ctx: Ctx,
  label: string,
  x: number,
  y: number,
  opts: {
    font: string;
    bg: string;
    fg: string;
    border?: string;
    padX?: number;
    height?: number;
    alignRight?: boolean;
  },
): number {
  const padX = opts.padX ?? 24;
  const h = opts.height ?? 48;
  ctx.font = opts.font;
  const tw = ctx.measureText(label).width;
  const w = tw + padX * 2;
  const left = opts.alignRight ? x - w : x;

  ctx.save();
  ctx.fillStyle = opts.bg;
  roundRect(ctx, left, y, w, h, h / 2);
  ctx.fill();
  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = opts.fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, left + w / 2, y + h / 2 + 1);
  ctx.restore();
  ctx.textBaseline = "alphabetic";
  return w;
}

function drawHeader(
  ctx: Ctx,
  font: string,
  topLabel: string,
  title: string,
  rightBadge?: string,
) {
  eyebrow(ctx, font, topLabel, M, 120, PALETTE.accent, INNER - (rightBadge ? 280 : 0));
  if (rightBadge) {
    drawPill(ctx, rightBadge, W - M, 86, {
      font: `700 22px ${font}`,
      bg: hexAlpha(PALETTE.accent, 0.16),
      fg: PALETTE.accent,
      border: hexAlpha(PALETTE.accent, 0.45),
      padX: 22,
      height: 44,
      alignRight: true,
    });
  }

  const size = fitFontSize(ctx, title, INNER, 78, 48, (px) => `800 ${px}px ${font}`);
  text(ctx, title, M - 2, 206, { font: `800 ${size}px ${font}`, color: PALETTE.ink, maxWidth: INNER, spacing: -2 });

  ctx.fillStyle = PALETTE.line;
  ctx.fillRect(M, 242, INNER, 2);
}

function drawCardOutline(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, stroke = PALETTE.line, lw = 2) {
  card(ctx, PALETTE, x, y, w, h, r);
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

export type BeatbackCardInput = {
  cardId: BeatbackCardId;
  data: BeatbackData;
  palette: YearPaletteProfile;
  vinylStyle: VinylStyle;
  showUsername: boolean;
  lang: Locale;
  font: string;
  covers: {
    album1: HTMLImageElement | null;
    quarters: Partial<Record<QuarterId, HTMLImageElement | null>>;
    /** Capas dos 5 álbuns mais ouvidos (faixa da contracapa). */
    strip?: (HTMLImageElement | null)[];
  };
  scale?: number;
};

/** Desenha um dos 6 cartões 9:16 do Beatback 2026 no canvas (padrão 1620 x 2880 px). */
export function drawBeatbackCard(canvas: HTMLCanvasElement, input: BeatbackCardInput): void {
  const scale = input.scale ?? RECAP_SCALE;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  const { cardId, data, palette, vinylStyle, showUsername, lang, font, covers } = input;
  PALETTE = cardPalette(cardId, cardId === "pressing" && covers.album1 ? sampleCoverRgb(covers.album1) : null);
  ctx.fillStyle = PALETTE.room;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  // Pôster do cartão (poster-cards.ts): o cartão tem a cor da sua cena e o vinil colorido
  // que contrasta com ela (as cores dos discos do site).
  drawPosterCard(ctx, PALETTE, {
    cardId,
    data,
    palette,
    vinylStyle,
    showUsername,
    lang,
    font,
    covers: { album1: covers.album1, quarters: covers.quarters, strip: covers.strip ?? [] },
    vinylColor: pickVinylFinish(hexToRgb(PALETTE.room), data.user.username).base,
  });

}

export type B2BCardInput = {
  data: B2BData;
  lang: Locale;
  font: string;
  covers: {
    topA: HTMLImageElement | null;
    topB: HTMLImageElement | null;
    swapAtoB: HTMLImageElement | null;
    swapBtoA: HTMLImageElement | null;
  };
  scale?: number;
};

/** Desenha o cartão compartilhável 9:16 (1620 x 2880 px) do Set B2B 2026. */
export function drawB2BCard(canvas: HTMLCanvasElement, input: B2BCardInput): void {
  const scale = input.scale ?? RECAP_SCALE;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  PALETTE = PALETTES[0];
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = PALETTE.room;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  const { data, lang, font, covers } = input;
  const b = BEATBACK_DICTS[lang].b2b;
  const tier = b.tiers[data.result.tier];

  drawHeader(ctx, font, b.eyebrow, `@${data.a.user.username} × @${data.b.user.username}`);

  // Dois pratos girando + Placar de sintonia central
  drawBeatbackVinyl(ctx, {
    cx: 280,
    cy: 455,
    radius: 162,
    style: "solid",
    solidColor: PALETTE.accent,
    swatches: [PALETTE.accent],
    seed: data.a.user.username,
    labelImage: covers.topA,
    holeColor: PALETTE.room,
  });
  drawBeatbackVinyl(ctx, {
    cx: 800,
    cy: 455,
    radius: 162,
    style: "solid",
    solidColor: TERRA,
    swatches: [TERRA],
    seed: data.b.user.username,
    labelImage: covers.topB,
    holeColor: PALETTE.room,
  });

  text(ctx, `@${data.a.user.username}`, 280, 662, {
    font: `700 26px ${font}`,
    color: PALETTE.accent,
    align: "center",
    maxWidth: 300,
  });
  text(ctx, `@${data.b.user.username}`, 800, 662, {
    font: `700 26px ${font}`,
    color: "#F07D54",
    align: "center",
    maxWidth: 300,
  });

  text(ctx, `${data.result.score}%`, W / 2, 482, {
    font: `800 104px ${font}`,
    color: PALETTE.ink,
    align: "center",
    spacing: -3,
  });
  eyebrow(ctx, font, b.syncLabel, W / 2, 524, PALETTE.inkFaint, 260, "center");

  // Título + frase do nível de sintonia
  text(ctx, tier.name, W / 2, 744, {
    font: `800 48px ${font}`,
    color: PALETTE.accent,
    align: "center",
    maxWidth: INNER,
  });
  lines(ctx, tier.line, W / 2, 796, {
    font: `500 28px ${font}`,
    color: PALETTE.inkSoft,
    align: "center",
    maxWidth: INNER - 60,
    maxLines: 2,
    lineHeight: 38,
  });

  // Cartão de Artistas em Comum
  const sharedY = 880;
  const sharedH = 472;
  drawCardOutline(ctx, M, sharedY, INNER, sharedH, 26);
  eyebrow(ctx, font, b.sharedHeading(data.result.sharedCount), M + 38, sharedY + 56, PALETTE.accent, INNER - 76);

  if (data.result.shared.length === 0) {
    lines(ctx, b.noShared, M + 38, sharedY + 132, {
      font: `600 32px ${font}`,
      color: PALETTE.inkSoft,
      maxWidth: INNER - 76,
      maxLines: 3,
      lineHeight: 44,
    });
  } else {
    data.result.shared.slice(0, 5).forEach((item, i) => {
      const y = sharedY + 114 + i * 70;
      const barW = INNER - 76;
      const total = Math.max(1, item.playsA + item.playsB);
      const wA = Math.round((barW * item.playsA) / total);

      text(ctx, item.name, M + 38, y, { font: `700 29px ${font}`, color: PALETTE.ink, maxWidth: barW - 220 });
      text(ctx, `${formatNumber(item.playsA, lang)} · ${formatNumber(item.playsB, lang)}`, M + 38 + barW, y, {
        font: `600 24px ${font}`,
        color: PALETTE.inkSoft,
        align: "right",
      });

      const barY = y + 14;
      ctx.save();
      roundRect(ctx, M + 38, barY, barW, 14, 7);
      ctx.clip();
      ctx.fillStyle = PALETTE.accent;
      ctx.fillRect(M + 38, barY, wA, 14);
      ctx.fillStyle = TERRA;
      ctx.fillRect(M + 38 + wA, barY, barW - wA, 14);
      ctx.restore();
    });
  }

  // Cartões Troca de Vinil
  const swapY = 1388;
  eyebrow(ctx, font, b.swapHeading, M, swapY + 26, PALETTE.accent, INNER);
  const swapCards = [
    {
      from: data.a.user.username,
      to: data.b.user.username,
      artist: data.result.swap.fromAtoB,
      img: covers.swapAtoB,
    },
    {
      from: data.b.user.username,
      to: data.a.user.username,
      artist: data.result.swap.fromBtoA,
      img: covers.swapBtoA,
    },
  ];
  const cardW = (INNER - 24) / 2;
  swapCards.forEach((sc, i) => {
    const x = M + i * (cardW + 24);
    const y = swapY + 52;
    drawCardOutline(ctx, x, y, cardW, 294, 24);
    cover(ctx, sc.img, x + 28, y + 28, 126, 126, 16, i);
    eyebrow(ctx, font, b.swapPrompt(sc.from, sc.to), x + 28, y + 194, PALETTE.inkFaint, cardW - 56);
    if (sc.artist) {
      text(ctx, sc.artist.name, x + 28, y + 240, {
        font: `800 34px ${font}`,
        color: PALETTE.ink,
        maxWidth: cardW - 56,
      });
      text(ctx, formatPlays(sc.artist.playcount, lang), x + 28, y + 274, {
        font: `600 22px ${font}`,
        color: PALETTE.accent,
        maxWidth: cardW - 56,
      });
    } else {
      lines(ctx, b.swapNone, x + 28, y + 236, {
        font: `500 24px ${font}`,
        color: PALETTE.inkSoft,
        maxWidth: cardW - 56,
        maxLines: 2,
        lineHeight: 32,
      });
    }
  });

  footer(ctx, PALETTE, font, SITE_HOST);
}
