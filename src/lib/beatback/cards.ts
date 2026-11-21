// Fábrica de cartões 9:16 (1620 x 2880 px) do Beatback 2026 e do Set B2B em Canvas 2D.
// Tudo desenhado no navegador sobre o layout lógico de 1080 x 1920 em escala 1,5x,
// seguindo exatamente a identidade "Loja de discos viva" e o logo novo do sulco.

import { DICTS } from "@/i18n";
import { INTL_LOCALE, type Locale } from "@/i18n/config";
import { countryFlag, countryName } from "./countries";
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
import { PALETTES } from "@/lib/recap/palettes";

export const BEATBACK_CARDS = ["backsleeve", "stack", "pressing", "quarters", "dna"] as const;
export type BeatbackCardId = (typeof BEATBACK_CARDS)[number];

export const BEATBACK_CARD_WIDTH = W * RECAP_SCALE;
export const BEATBACK_CARD_HEIGHT = H * RECAP_SCALE;

const PALETTE = PALETTES[0]; // Âmbar (#15120F room, #221D19 card, #E8A13A accent)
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

function fmtHeight(cm: number, meters: number, intlLocale: string): string {
  if (cm >= 100) {
    return `${new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(meters)} m`;
  }
  return `${cm} cm`;
}

function fmtWeight(kg: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kg);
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
  };
  scale?: number;
};

/** Desenha um dos 5 cartões 9:16 do Beatback 2026 no canvas (padrão 1620 x 2880 px). */
export function drawBeatbackCard(canvas: HTMLCanvasElement, input: BeatbackCardInput): void {
  const scale = input.scale ?? RECAP_SCALE;
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = PALETTE.room;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  const { cardId, data, palette, vinylStyle, showUsername, lang, font, covers } = input;
  const dict = DICTS[lang].beatback;
  const intlLocale = INTL_LOCALE[lang];
  const handle = showUsername ? `@${data.user.username}` : dict.export.anonymousEdition;

  // ---------- 1. CONTRACAPA OFICIAL ----------
  if (cardId === "backsleeve") {
    const arch = dict.slides.dna.archetypes[data.equalizer.archetype];
    drawHeader(ctx, font, showUsername ? `@${data.user.username} · ${data.year}` : dict.export.anonymousEdition, "beatback 2026", arch.name);

    // Vinil saindo atrás da capa nº 1
    const sleeveSide = 450;
    const sleeveX = M;
    const sleeveY = 300;
    drawBeatbackVinyl(ctx, {
      cx: 695,
      cy: sleeveY + sleeveSide / 2,
      radius: 242,
      style: vinylStyle,
      swatches: palette.swatches,
      seed: data.user.username,
      labelImage: covers.album1,
      accent: PALETTE.accent,
      holeColor: PALETTE.room,
    });

    // Sombra + Capa do Álbum nº 1
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.58)";
    ctx.shadowBlur = 38 * scale;
    ctx.shadowOffsetY = 18 * scale;
    ctx.fillStyle = "#000";
    roundRect(ctx, sleeveX, sleeveY, sleeveSide, sleeveSide, 18);
    ctx.fill();
    ctx.restore();
    cover(ctx, covers.album1, sleeveX, sleeveY, sleeveSide, sleeveSide, 18, 0);

    // Swatches + legenda do álbum nº 1 abaixo da capa
    let dotX = M + 14;
    for (const hex of palette.swatches.slice(0, 5)) {
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(dotX, 804, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.stroke();
      dotX += 38;
    }
    if (data.albumOfYear) {
      const caption = `${data.albumOfYear.album.name} — ${data.albumOfYear.album.artist}`;
      text(ctx, caption, dotX + 12, 813, {
        font: `600 25px ${font}`,
        color: PALETTE.inkSoft,
        maxWidth: W - M - (dotX + 12),
      });
    }

    // Cartão Contracapa: Lado A (Artistas) + Lado B (Músicas)
    const boxY = 860;
    const boxH = 560;
    drawCardOutline(ctx, M, boxY, INNER, boxH, 28);
    ctx.fillStyle = PALETTE.line;
    ctx.fillRect(W / 2, boxY + 34, 2, boxH - 68);

    const colW = INNER / 2 - 58;
    const leftX = M + 36;
    const rightX = W / 2 + 34;

    eyebrow(ctx, font, dict.slides.backsleeve.sideA, leftX, boxY + 68, PALETTE.accent, colW);
    data.topArtists.slice(0, 5).forEach((artist, i) => {
      const y = boxY + 136 + i * 86;
      text(ctx, `0${i + 1}`, leftX, y, { font: `700 24px ${font}`, color: PALETTE.accent });
      text(ctx, artist.name, leftX + 44, y, { font: `800 32px ${font}`, color: PALETTE.ink, maxWidth: colW - 44 });
      text(ctx, formatPlays(artist.playcount, lang), leftX + 44, y + 30, {
        font: `500 22px ${font}`,
        color: PALETTE.inkFaint,
        maxWidth: colW - 44,
      });
    });

    eyebrow(ctx, font, dict.slides.backsleeve.sideB, rightX, boxY + 68, PALETTE.accent, colW);
    data.topTracks.slice(0, 5).forEach((track, i) => {
      const y = boxY + 136 + i * 86;
      text(ctx, `0${i + 1}`, rightX, y, { font: `700 24px ${font}`, color: PALETTE.accent });
      text(ctx, track.name, rightX + 44, y, { font: `800 29px ${font}`, color: PALETTE.ink, maxWidth: colW - 44 });
      text(ctx, track.artist, rightX + 44, y + 30, {
        font: `500 22px ${font}`,
        color: PALETTE.inkSoft,
        maxWidth: colW - 44,
      });
    });

    // Ficha técnica (4 células 2x2)
    const specY = 1456;
    const cellW = (INNER - 22) / 2;
    const cellH = 132;
    const heightStr = fmtHeight(data.vinylStack.heightCm, data.vinylStack.heightMeters, intlLocale);
    const topGenre = data.genres?.[0]?.name ?? "—";
    const shelfLabel = data.recordShelf ? dict.slides.dna.zones[data.recordShelf.zone].name : arch.name;

    const specs = [
      {
        label: dict.slides.backsleeve.specScrobbles,
        value: formatNumber(data.totals.plays, lang),
        sub: `${formatNumber(data.vinylStack.minutes, lang)} ${dict.slides.stack.minutes}`,
        accent: false,
      },
      {
        label: dict.slides.backsleeve.specLps,
        value: dict.slides.stack.lpsUnit(data.vinylStack.lps),
        sub: `${heightStr} · ${fmtWeight(data.vinylStack.weightKg, intlLocale)} kg`,
        accent: true,
      },
      {
        label: dict.slides.backsleeve.specGenre,
        value: topGenre,
        sub: data.passport.totalCountries >= 2 ? dict.slides.dna.passportCount(data.passport.totalCountries) : `${formatNumber(data.totals.uniqueArtists, lang)} ${dict.slides.stack.artists}`,
        accent: false,
      },
      {
        label: dict.slides.dna.shelfLabel,
        value: shelfLabel,
        sub: data.recordShelf ? `${dict.slides.dna.underground} ${data.recordShelf.undergroundPct}%` : arch.name,
        accent: false,
      },
    ];

    specs.forEach((sp, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = M + col * (cellW + 22);
      const y = specY + row * (cellH + 20);
      drawCardOutline(ctx, x, y, cellW, cellH, 22);
      eyebrow(ctx, font, sp.label, x + 28, y + 40, PALETTE.inkFaint, cellW - 56);
      text(ctx, sp.value, x + 28, y + 86, {
        font: `800 34px ${font}`,
        color: sp.accent ? PALETTE.accent : PALETTE.ink,
        maxWidth: cellW - 56,
      });
      text(ctx, sp.sub, x + 28, y + 114, {
        font: `500 22px ${font}`,
        color: PALETTE.inkSoft,
        maxWidth: cellW - 56,
      });
    });

    footer(ctx, PALETTE, font, SITE_HOST);
    return;
  }

  // ---------- 2. PILHA FÍSICA DE VINIS ----------
  if (cardId === "stack") {
    const { vinylStack, totals, yearDuel } = data;
    const s = dict.slides.stack;
    drawHeader(ctx, font, `${s.eyebrow} · ${handle}`, s.title);

    // Cartão principal de volume
    drawCardOutline(ctx, M, 286, INNER, 360, 28);
    const bigNum = formatNumber(totals.plays, lang);
    const numPx = fitFontSize(ctx, bigNum, INNER - 72, 128, 72, (px) => `800 ${px}px ${font}`);
    text(ctx, bigNum, M + 40, 434, { font: `800 ${numPx}px ${font}`, color: PALETTE.ink, spacing: -3 });
    eyebrow(ctx, font, s.scrobbles, M + 42, 482, PALETTE.inkSoft, INNER - 84);

    if (yearDuel) {
      const deltaText =
        yearDuel.deltaPct > 0
          ? s.deltaUp(yearDuel.deltaPct)
          : yearDuel.deltaPct < 0
            ? s.deltaDown(yearDuel.deltaPct)
            : s.deltaSame;
      drawPill(ctx, deltaText, W - M - 36, 324, {
        font: `700 24px ${font}`,
        bg: hexAlpha(PALETTE.accent, 0.16),
        fg: PALETTE.accent,
        border: hexAlpha(PALETTE.accent, 0.45),
        padX: 22,
        height: 48,
        alignRight: true,
      });
    }

    ctx.fillStyle = PALETTE.line;
    ctx.fillRect(M + 40, 520, INNER - 80, 2);

    const trios = [
      { value: formatNumber(vinylStack.minutes, lang), label: s.minutes },
      { value: formatNumber(totals.uniqueArtists, lang), label: s.artists },
      { value: formatNumber(totals.uniqueAlbums, lang), label: s.albums },
    ];
    trios.forEach((tr, i) => {
      const x = M + 40 + i * ((INNER - 80) / 3);
      text(ctx, tr.value, x, 578, { font: `800 42px ${font}`, color: PALETTE.ink, maxWidth: 260 });
      eyebrow(ctx, font, tr.label, x, 616, PALETTE.inkFaint, 260);
    });

    // Cartão da Torre Física de LPs
    const towerY = 688;
    const towerH = 1045;
    drawCardOutline(ctx, M, towerY, INNER, towerH, 28);

    const heightLabel = fmtHeight(vinylStack.heightCm, vinylStack.heightMeters, intlLocale);
    const weightLabel = fmtWeight(vinylStack.weightKg, intlLocale);

    // Torre desenhada à esquerda
    const discCount = Math.max(8, Math.min(28, Math.round(Math.sqrt(Math.max(1, vinylStack.lps)) * 1.65)));
    const spineColors = ["#2B231D", "#3B3128", "#26201B", TERRA, "#352C24", PALETTE.accent];
    const baseY = towerY + towerH - 95;
    const discH = 22;
    const discGap = 7;
    const centerTowerX = M + 210;

    for (let i = 0; i < discCount; i++) {
      const w = 250 + ((i * 19) % 44) - 22;
      const y = baseY - (i + 1) * (discH + discGap);
      ctx.fillStyle = spineColors[i % spineColors.length];
      roundRect(ctx, centerTowerX - w / 2, y, w, discH, 5);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(centerTowerX - w / 2 + 12, y + 4, w - 24, 3);
    }

    // Cota vertical de altura ao lado da torre
    const topTowerY = baseY - discCount * (discH + discGap);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(M + 62, topTowerY);
    ctx.lineTo(M + 62, baseY);
    ctx.moveTo(M + 50, topTowerY);
    ctx.lineTo(M + 74, topTowerY);
    ctx.moveTo(M + 50, baseY);
    ctx.lineTo(M + 74, baseY);
    ctx.stroke();

    // Textos à direita da torre
    const rightX = M + 395;
    const rightW = INNER - 435;
    eyebrow(ctx, font, `${heightLabel} · ${weightLabel} KG`, rightX, towerY + 260, PALETTE.accent, rightW);
    const lpTitle = s.lpsUnit(vinylStack.lps);
    const lpSize = fitFontSize(ctx, lpTitle, rightW, 66, 40, (px) => `800 ${px}px ${font}`);
    text(ctx, lpTitle, rightX, towerY + 340, { font: `800 ${lpSize}px ${font}`, color: PALETTE.ink, maxWidth: rightW });

    const tierEndY = lines(ctx, s.tiers[vinylStack.tier], rightX, towerY + 440, {
      font: `700 40px ${font}`,
      color: PALETTE.inkSoft,
      maxWidth: rightW,
      maxLines: 4,
      lineHeight: 54,
    });

    drawPill(ctx, `${formatNumber(vinylStack.hours, lang)} ${s.hours}`, rightX, tierEndY + 34, {
      font: `700 28px ${font}`,
      bg: PALETTE.card2,
      fg: PALETTE.ink,
      border: PALETTE.line,
      padX: 26,
      height: 58,
    });

    drawPill(ctx, `${new Intl.NumberFormat(intlLocale).format(vinylStack.days)} ${s.days}`, rightX, tierEndY + 112, {
      font: `700 26px ${font}`,
      bg: hexAlpha(PALETTE.accent, 0.14),
      fg: PALETTE.accent,
      border: hexAlpha(PALETTE.accent, 0.4),
      padX: 26,
      height: 54,
    });

    footer(ctx, PALETTE, font, SITE_HOST);
    return;
  }

  // ---------- 3. A PRENSAGEM (VINIL SPLATTER + ÁLBUM DO ANO) ----------
  if (cardId === "pressing") {
    const pr = dict.slides.pressing;
    const mood = pr.moods[palette.mood];
    drawHeader(ctx, font, `${pr.eyebrow} · ${handle}`, pr.title);

    drawBeatbackVinyl(ctx, {
      cx: W / 2,
      cy: 615,
      radius: 305,
      style: vinylStyle,
      swatches: palette.swatches,
      seed: data.user.username,
      labelImage: covers.album1,
      accent: PALETTE.accent,
      holeColor: PALETTE.room,
    });

    // Régua de swatches (ficha de cores reais)
    const sw = palette.swatches.slice(0, 5);
    const step = 165;
    const startX = W / 2 - ((sw.length - 1) * step) / 2;
    sw.forEach((hex, i) => {
      const cx = startX + i * step;
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.arc(cx, 1020, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, hex, cx, 1094, { font: `600 22px ${font}`, color: PALETTE.inkSoft, align: "center" });
    });

    // Cartão do clima cromático
    drawCardOutline(ctx, M, 1142, INNER, 212, 26);
    text(ctx, mood.name, M + 38, 1214, { font: `800 44px ${font}`, color: PALETTE.accent, maxWidth: INNER - 76 });
    lines(ctx, mood.line, M + 38, 1268, {
      font: `500 30px ${font}`,
      color: PALETTE.inkSoft,
      maxWidth: INNER - 76,
      maxLines: 2,
      lineHeight: 40,
    });

    // Cartão Álbum do Ano
    if (data.albumOfYear) {
      const lead = data.albumOfYear;
      drawCardOutline(ctx, M, 1392, INNER, 340, 26);
      cover(ctx, covers.album1, M + 36, 1428, 268, 268, 18, 0);
      const tx = M + 340;
      const tw = INNER - 376;
      eyebrow(ctx, font, pr.albumOfYear, tx, 1468, PALETTE.inkFaint, tw);
      const afterTitle = lines(ctx, lead.album.name, tx, 1528, {
        font: `800 42px ${font}`,
        color: PALETTE.ink,
        maxWidth: tw,
        maxLines: 2,
        lineHeight: 50,
      });
      text(ctx, `${lead.album.artist} · ${formatPlays(lead.album.playcount, lang)}`, tx, afterTitle + 10, {
        font: `500 26px ${font}`,
        color: PALETTE.inkSoft,
        maxWidth: tw,
      });
      if (lead.fullListens !== null) {
        drawPill(ctx, pr.fullListens(formatNumber(lead.fullListens, lang)), tx, 1644, {
          font: `700 23px ${font}`,
          bg: hexAlpha(PALETTE.accent, 0.16),
          fg: PALETTE.accent,
          border: hexAlpha(PALETTE.accent, 0.45),
          padX: 22,
          height: 46,
        });
      }
    }

    footer(ctx, PALETTE, font, SITE_HOST);
    return;
  }

  // ---------- 4. AS 4 FASES DO ANO (Q1–Q4) ----------
  if (cardId === "quarters") {
    const qDict = dict.slides.quarters;
    drawHeader(ctx, font, `${qDict.eyebrow} · ${handle}`, qDict.title);

    const startY = 286;
    const cardH = 278;
    const gap = 28;
    data.quarters.quarters.forEach((q, idx) => {
      const y = startY + idx * (cardH + gap);
      drawCardOutline(
        ctx,
        M,
        y,
        INNER,
        cardH,
        26,
        q.isPeak ? PALETTE.accent : PALETTE.line,
        q.isPeak ? 3 : 2,
      );

      const img = covers.quarters[q.id] ?? null;
      cover(ctx, img, M + 32, y + 41, 196, 196, 18, idx);

      const tx = M + 260;
      const tw = INNER - 296;
      eyebrow(ctx, font, qDict.labels[q.id], tx, y + 72, q.isPeak ? PALETTE.accent : PALETTE.inkFaint, tw - 210);
      if (q.isPeak) {
        drawPill(ctx, qDict.peakBadge, W - M - 32, y + 36, {
          font: `800 20px ${font}`,
          bg: PALETTE.accent,
          fg: PALETTE.accentInk,
          padX: 20,
          height: 40,
          alignRight: true,
        });
      }

      const artistLabel = q.topArtist ? q.topArtist.name : qDict.noData;
      text(ctx, artistLabel, tx, y + 136, { font: `800 44px ${font}`, color: PALETTE.ink, maxWidth: tw - 170 });
      text(ctx, formatNumber(q.totalPlays, lang), W - M - 34, y + 136, {
        font: `700 32px ${font}`,
        color: q.isPeak ? PALETTE.accent : PALETTE.inkSoft,
        align: "right",
      });

      // Barra de intensidade do sulco
      const barY = y + 186;
      const barW = tw;
      const fillW = q.totalPlays > 0 ? Math.max(36, Math.round(barW * q.intensity)) : 0;
      ctx.fillStyle = PALETTE.line;
      roundRect(ctx, tx, barY, barW, 20, 10);
      ctx.fill();
      if (fillW > 0) {
        ctx.fillStyle = q.isPeak ? PALETTE.accent : TERRA;
        roundRect(ctx, tx, barY, fillW, 20, 10);
        ctx.fill();
      }
    });

    // Veredito de trajetória
    drawCardOutline(ctx, M, 1528, INNER, 204, 26);
    lines(ctx, qDict.trajectories[data.quarters.trajectory], M + 42, 1608, {
      font: `700 34px ${font}`,
      color: PALETTE.ink,
      maxWidth: INNER - 84,
      maxLines: 3,
      lineHeight: 46,
    });

    footer(ctx, PALETTE, font, SITE_HOST);
    return;
  }

  // ---------- 5. DNA DA LOJA (PRATELEIRA + PASSAPORTE + EQUALIZADOR + ARQUÉTIPO) ----------
  const dna = dict.slides.dna;
  const { recordShelf, passport, equalizer } = data;
  const arch = dna.archetypes[equalizer.archetype];
  drawHeader(ctx, font, `${dna.eyebrow} · ${handle}`, dna.title);

  let nextY = 286;

  // Prateleira da Loja
  if (recordShelf) {
    const h = 475;
    drawCardOutline(ctx, M, nextY, INNER, h, 26);
    eyebrow(ctx, font, dna.shelfLabel, M + 38, nextY + 56, PALETTE.inkFaint, INNER - 76);
    text(ctx, dna.zones[recordShelf.zone].name, M + 38, nextY + 116, {
      font: `800 48px ${font}`,
      color: PALETTE.accent,
      maxWidth: INNER - 76,
    });
    lines(ctx, dna.zones[recordShelf.zone].line, M + 38, nextY + 166, {
      font: `500 28px ${font}`,
      color: PALETTE.inkSoft,
      maxWidth: INNER - 76,
      maxLines: 2,
      lineHeight: 38,
    });

    // Barra Garimpo <-> Mainstream
    const barX = M + 38;
    const barY = nextY + 258;
    const barW = INNER - 76;
    ctx.fillStyle = PALETTE.line;
    roundRect(ctx, barX, barY, barW, 22, 11);
    ctx.fill();
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, TERRA);
    grad.addColorStop(1, PALETTE.accent);
    ctx.fillStyle = grad;
    roundRect(ctx, barX, barY, Math.max(24, (barW * recordShelf.mainstreamPct) / 100), 22, 11);
    ctx.fill();

    const dotX = barX + (barW * recordShelf.mainstreamPct) / 100;
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(dotX, barY + 11, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.room;
    ctx.lineWidth = 5;
    ctx.stroke();

    text(ctx, `${dna.underground} ${recordShelf.undergroundPct}%`, barX, barY + 58, {
      font: `700 24px ${font}`,
      color: PALETTE.inkSoft,
    });
    text(ctx, `${dna.mainstream} ${recordShelf.mainstreamPct}%`, barX + barW, barY + 58, {
      font: `700 24px ${font}`,
      color: PALETTE.inkSoft,
      align: "right",
    });

    // Achado da Caixa
    ctx.fillStyle = PALETTE.line;
    ctx.fillRect(barX, nextY + 356, barW, 2);
    eyebrow(ctx, font, dna.hiddenGem, barX, nextY + 402, PALETTE.accent, 340);
    text(ctx, recordShelf.hiddenGem.name, barX, nextY + 446, {
      font: `800 34px ${font}`,
      color: PALETTE.ink,
      maxWidth: barW - 320,
    });
    text(ctx, dna.listeners(formatNumber(recordShelf.hiddenGem.listeners, lang)), barX + barW, nextY + 444, {
      font: `600 24px ${font}`,
      color: PALETTE.inkSoft,
      align: "right",
      maxWidth: 310,
    });

    nextY += h + 28;
  }

  // Passaporte Musical
  if (passport.totalCountries >= 2) {
    const h = 216;
    drawCardOutline(ctx, M, nextY, INNER, h, 26);
    eyebrow(ctx, font, dna.passportLabel, M + 38, nextY + 56, PALETTE.inkFaint, INNER - 280);
    drawPill(ctx, dna.passportCount(passport.totalCountries), W - M - 36, nextY + 26, {
      font: `700 22px ${font}`,
      bg: hexAlpha(PALETTE.accent, 0.16),
      fg: PALETTE.accent,
      padX: 20,
      height: 42,
      alignRight: true,
    });

    let pillX = M + 38;
    let pillY = nextY + 96;
    for (const c of passport.countries.slice(0, 6)) {
      const label = `${countryFlag(c.code)} ${countryName(c.code, intlLocale)}`;
      ctx.font = `700 25px ${font}`;
      const needW = ctx.measureText(label).width + 44;
      if (pillX + needW > W - M - 34) {
        if (pillY > nextY + 110) break;
        pillX = M + 38;
        pillY += 58;
      }
      const drawnW = drawPill(ctx, label, pillX, pillY, {
        font: `700 25px ${font}`,
        bg: PALETTE.card2,
        fg: PALETTE.ink,
        border: PALETTE.line,
        padX: 22,
        height: 46,
      });
      pillX += drawnW + 14;
    }

    nextY += h + 28;
  }

  // Equalizador Hi-Fi + Arquétipo
  const eqH = Math.max(460, 1745 - nextY);
  drawCardOutline(ctx, M, nextY, INNER, eqH, 26, PALETTE.accent, 3);
  eyebrow(ctx, font, dna.equalizerLabel, M + 38, nextY + 54, PALETTE.inkFaint, INNER - 76);

  const barItems: { key: keyof typeof equalizer.bars; value: number }[] = [
    { key: "obsession", value: equalizer.bars.obsession },
    { key: "digging", value: equalizer.bars.digging },
    { key: "albumFocus", value: equalizer.bars.albumFocus },
    { key: "discovery", value: equalizer.bars.discovery },
  ];
  const barTrackH = Math.min(250, eqH - 290);
  const barTop = nextY + 92;
  const colStep = (INNER - 80) / 4;
  barItems.forEach((b, i) => {
    const cx = M + 40 + colStep * i + colStep / 2;
    const trackW = 54;
    ctx.fillStyle = PALETTE.line;
    roundRect(ctx, cx - trackW / 2, barTop, trackW, barTrackH, trackW / 2);
    ctx.fill();

    const fillH = Math.max(trackW, Math.round((barTrackH * b.value) / 100));
    ctx.fillStyle = i % 2 === 0 ? PALETTE.accent : TERRA;
    roundRect(ctx, cx - trackW / 2, barTop + barTrackH - fillH, trackW, fillH, trackW / 2);
    ctx.fill();

    text(ctx, String(b.value), cx, barTop + barTrackH + 40, {
      font: `800 30px ${font}`,
      color: PALETTE.ink,
      align: "center",
    });
    text(ctx, dna.bars[b.key].toLocaleUpperCase("pt-BR"), cx, barTop + barTrackH + 72, {
      font: `700 20px ${font}`,
      color: PALETTE.inkFaint,
      align: "center",
    });
  });

  const badgeY = barTop + barTrackH + 108;
  ctx.fillStyle = PALETTE.line;
  ctx.fillRect(M + 38, badgeY, INNER - 76, 2);
  text(ctx, arch.name, M + 38, badgeY + 62, {
    font: `800 44px ${font}`,
    color: PALETTE.accent,
    maxWidth: INNER - 76,
  });
  lines(ctx, arch.line, M + 38, badgeY + 112, {
    font: `500 28px ${font}`,
    color: PALETTE.inkSoft,
    maxWidth: INNER - 76,
    maxLines: 2,
    lineHeight: 38,
  });

  footer(ctx, PALETTE, font, SITE_HOST);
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

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = PALETTE.room;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";

  const { data, lang, font, covers } = input;
  const b = DICTS[lang].beatback.b2b;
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
