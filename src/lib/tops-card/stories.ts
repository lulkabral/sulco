// Cards da aba Tops no formato Stories (1080 × 1920, exportados em 2×), desenho de dezembro de 2026:
// Artistas "retrato" (foto do nº 1 de ponta a ponta), Álbuns e Músicas com a capa do nº 1 ao lado do
// nome e a lista com barras, e Gêneros "cartaz de letras" (o tamanho da palavra é o peso).
// O Quadrado (1080 × 1080) usa as mesmas ideias, arrumadas para o formato largo.

import { DICTS } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { listenMinutes } from "@/lib/artist-profile";
import { cover, fitFontSize, hexAlpha, measureWith, roundRect, text, type Ctx } from "@/lib/recap/helpers";
import { wrapText } from "@/lib/canvas/text";
import { drawFooter, type TopsCardData, type TopsCardItem, type TopsCardOptions } from "./draw";
import { TOPS_HEIGHT_SQUARE, TOPS_HEIGHT_STORIES, TOPS_SCALE, TOPS_WIDTH, type MastheadLayout } from "./layout";
import { genreWordSizes, hoursAndMinutes, shareOfTotal } from "./stories-math";
import { auraAllowed, drawAura } from "./aura";
import { genreCardColor } from "./genre-colors";

const W = TOPS_WIDTH;
const H = TOPS_HEIGHT_STORIES;
const HS = TOPS_HEIGHT_SQUARE;
const M = 72;
const INNER = W - M * 2;
const RIGHT = W - M;

/** Rodapé na mesma posição do desenho anterior (crédito, endereço e logo). */
const FOOTER: MastheadLayout = {
  width: W,
  height: H,
  margin: M,
  inner: INNER,
  headTop: 0,
  metaY: 0,
  ruleY: 0,
  titleTop: 0,
  titleY: 0,
  titleSize: 0,
  periodY: 0,
  periodH: 0,
  contentTop: 0,
  contentBottom: 0,
  footerTop: 1790,
  footerH: 88,
};

/** Rodapé do Quadrado, na mesma altura do desenho anterior. */
const FOOTER_SQUARE: MastheadLayout = { ...FOOTER, height: HS, footerTop: 990, footerH: 52 };

/** Onde a lista do Quadrado pode ir (entre o título e o rodapé). */
const SQ_BOTTOM = 966;

/** Desenha o card de Tops (Stories ou Quadrado). */
export function drawTopsPoster(canvas: HTMLCanvasElement, data: TopsCardData, options: TopsCardOptions): void {
  const square = options.format !== "stories";
  const height = square ? HS : H;
  const scale = options.scale ?? TOPS_SCALE;
  canvas.width = W * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = options.palette.room;
  ctx.fillRect(0, 0, W, height);
  if (options.background === "aura" && auraAllowed(options.palette.id)) {
    drawAura(ctx, W, height, options.palette, options.seed ?? "");
  }

  if (square) {
    if (options.kind === "artists") drawArtistsSquare(ctx, data, options);
    else if (options.kind === "albums") drawSideCard(ctx, data, options, "albums");
    else if (options.kind === "tracks") drawSideCard(ctx, data, options, "tracks");
    else drawGenresSquare(ctx, data, options);
    drawFooter(ctx, FOOTER_SQUARE, options);
    return;
  }

  if (options.kind === "artists") drawArtists(ctx, data, options);
  else if (options.kind === "albums") drawSideCard(ctx, data, options, "albums");
  else if (options.kind === "tracks") drawSideCard(ctx, data, options, "tracks");
  else drawGenres(ctx, data, options);

  drawFooter(ctx, FOOTER, options);
}

// ---------------- peças comuns ----------------

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Topo: @usuário à esquerda e o período numa pílula na cor de destaque, à direita. */
function drawHeader(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  const sq = o.format !== "stories";
  const size = sq ? 30 : 34;
  const padX = sq ? 24 : 28;
  const pillH = sq ? 54 : 62;
  const top = sq ? 40 : 50;
  ctx.font = `800 ${size}px ${f}`;
  ctx.letterSpacing = `${-size * 0.02}px`;
  const maxText = INNER * 0.62;
  const textW = Math.min(maxText, ctx.measureText(d.periodLabel).width);
  ctx.letterSpacing = "0px";
  const pillW = textW + padX * 2;
  ctx.fillStyle = p.accent;
  roundRect(ctx, RIGHT - pillW, top, pillW, pillH, pillH / 2);
  ctx.fill();
  text(ctx, d.periodLabel, RIGHT - pillW + padX, top + pillH / 2 + size * 0.34, {
    font: `800 ${size}px ${f}`,
    color: p.accentInk,
    maxWidth: maxText,
    spacing: -size * 0.02,
  });

  if (o.showUsername && d.username) {
    text(ctx, `@${d.username}`, M, top + pillH / 2 + (sq ? 9 : 10), {
      font: `500 ${sq ? 26 : 28}px ${f}`,
      color: p.ink,
      maxWidth: INNER - pillW - 32,
    });
  }
}

/** Título grande ("top álbuns.") com o ponto na cor de destaque. */
function drawTitle(ctx: Ctx, label: string, o: TopsCardOptions) {
  const f = o.font;
  const sq = o.format !== "stories";
  const size = sq ? 76 : 96;
  const y = sq ? 164 : 210;
  const spacing = -size * 0.045;
  text(ctx, label, M - 2, y, { font: `800 ${size}px ${f}`, color: o.palette.ink, spacing });
  ctx.font = `800 ${size}px ${f}`;
  ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(label).width;
  ctx.letterSpacing = "0px";
  text(ctx, ".", M - 2 + w + 2, y, { font: `800 ${size}px ${f}`, color: o.palette.accent });
}

/** Imagem recortada para preencher o retângulo, com o ponto de foco na vertical (0 = topo). */
function drawFill(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, focusY: number, o: TopsCardOptions, letter: string) {
  if (!img || img.naturalWidth === 0) {
    ctx.fillStyle = o.palette.card2;
    ctx.fillRect(x, y, w, h);
    text(ctx, letter.toUpperCase(), x + w / 2, y + h * 0.62, {
      font: `800 ${Math.round(Math.min(w, h) * 0.4)}px ${o.font}`,
      color: hexAlpha(o.palette.ink, 0.5),
      align: "center",
    });
    return;
  }
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / k;
  const sh = h / k;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) * focusY;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawCircle(ctx: Ctx, img: HTMLImageElement | null, cx: number, cy: number, dia: number, o: TopsCardOptions, letter: string, ring = 0, ringColor?: string) {
  const r = dia / 2;
  // Aro de fora na cor pedida (gêneros), com o aro da cor do fundo por dentro separando as fotos.
  if (ringColor) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + ring + 3, 0, Math.PI * 2);
    ctx.fillStyle = ringColor;
    ctx.fill();
  }
  if (ring > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + ring, 0, Math.PI * 2);
    ctx.fillStyle = o.palette.room;
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  drawFill(ctx, img, cx - r, cy - r, dia, dia, 0.2, o, letter);
  ctx.restore();
}

function drawSquare(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, side: number, radius: number, index: number, shadow: boolean) {
  if (shadow) {
    ctx.save();
    const k = ctx.getTransform().a;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 40 * k;
    ctx.shadowOffsetY = 20 * k;
    ctx.fillStyle = "#000";
    roundRect(ctx, x, y, side, side, radius);
    ctx.fill();
    ctx.restore();
  }
  cover(ctx, img, x, y, side, side, radius, index);
}

type RowSpec = {
  top: number;
  /** Começo da linha (padrão: a margem). */
  left?: number;
  height: number;
  /** Imagem do item: "circle" (artista), "square" (capa) ou "none" (música). */
  image: "circle" | "square" | "none";
  imageSize: number;
  rankSize: number;
  nameSize: number;
  /** Artista embaixo do nome ("below") ou na mesma linha, em cinza ("inline"). */
  detail: "below" | "inline" | "none";
  detailSize: number;
  barH: number;
  barGap: number;
  countSize: number;
};

/** Lista de 2 a 10: número, imagem, nome (e artista), barra proporcional ao nº 1 e plays à direita. */
function drawRows(ctx: Ctx, items: TopsCardItem[], max: number, spec: RowSpec, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  items.forEach((item, i) => {
    const cy = spec.top + i * spec.height + spec.height / 2;
    const left = spec.left ?? M;
    text(ctx, pad2(item.rank), left, cy + spec.rankSize * 0.35, {
      font: `700 ${spec.rankSize}px ${f}`,
      color: p.accent,
    });
    const gap = spec.rankSize < 28 ? 16 : 24;
    let x = left + (spec.rankSize >= 28 ? 48 : spec.rankSize * 1.5) + gap;
    if (spec.image !== "none") {
      if (spec.image === "circle") drawCircle(ctx, item.image, x + spec.imageSize / 2, cy, spec.imageSize, o, item.name);
      else drawSquare(ctx, item.image, x, cy - spec.imageSize / 2, spec.imageSize, 6, item.rank, false);
      x += spec.imageSize + gap;
    }

    let right = RIGHT;
    if (o.showNumbers) {
      const count = formatNumber(item.playcount, o.lang);
      ctx.font = `700 ${spec.countSize}px ${f}`;
      const cw = Math.max(ctx.measureText(count).width, spec.countSize * 1.6);
      text(ctx, count, RIGHT, cy + spec.countSize * 0.35, { font: `700 ${spec.countSize}px ${f}`, color: p.ink, align: "right" });
      right = RIGHT - cw - (spec.countSize < 28 ? 20 : 28);
    }
    const w = right - x;

    const nameH = spec.nameSize * 1.08;
    const detailH = spec.detail === "below" && item.detail ? spec.detailSize * 1.3 + 4 : 0;
    const blockH = nameH + detailH + spec.barGap + spec.barH;
    const top = cy - blockH / 2;
    const nameY = top + spec.nameSize * 0.84;
    const nameFont = `800 ${spec.nameSize}px ${f}`;

    if (spec.detail === "inline" && item.detail) {
      ctx.font = nameFont;
      ctx.letterSpacing = `${-spec.nameSize * 0.03}px`;
      const nameW = Math.min(ctx.measureText(item.name).width, w * 0.72);
      ctx.letterSpacing = "0px";
      text(ctx, item.name, x, nameY, { font: nameFont, color: p.ink, maxWidth: w * 0.72, spacing: -spec.nameSize * 0.03 });
      const restW = w - nameW - 14;
      if (restW > 60) {
        text(ctx, item.detail, x + nameW + 14, nameY, { font: `500 ${spec.detailSize}px ${f}`, color: p.inkSoft, maxWidth: restW });
      }
    } else {
      text(ctx, item.name, x, nameY, { font: nameFont, color: p.ink, maxWidth: w, spacing: -spec.nameSize * 0.03 });
      if (spec.detail === "below" && item.detail) {
        text(ctx, item.detail, x, top + nameH + 4 + spec.detailSize * 0.9, {
          font: `500 ${spec.detailSize}px ${f}`,
          color: p.inkSoft,
          maxWidth: w,
        });
      }
    }

    const barY = top + nameH + detailH + spec.barGap;
    ctx.fillStyle = hexAlpha(p.ink, 0.12);
    roundRect(ctx, x, barY, w, spec.barH, spec.barH / 2);
    ctx.fill();
    const frac = max > 0 ? Math.max(0.02, Math.min(1, item.playcount / max)) : 0;
    ctx.fillStyle = p.accent;
    roundRect(ctx, x, barY, Math.max(spec.barH, w * frac), spec.barH, spec.barH / 2);
    ctx.fill();
  });
}

// ---------------- Artistas: retrato ----------------

function drawArtists(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  const dict = DICTS[o.lang];
  const ten = o.count === 10;
  const lead = d.items[0];
  if (!lead) return;
  const photoH = ten ? 900 : 1180;

  drawFill(ctx, lead.image, 0, 0, W, photoH, 0.25, o, lead.name);
  const g = ctx.createLinearGradient(0, 0, 0, photoH);
  g.addColorStop(0, hexAlpha(p.room, 0.7));
  g.addColorStop(0.22, hexAlpha(p.room, 0));
  g.addColorStop(0.48, hexAlpha(p.room, 0));
  g.addColorStop(0.98, p.room);
  g.addColorStop(1, p.room);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, photoH + 1);

  drawHeader(ctx, d, o);

  const heroTop = ten ? 600 : 840;
  const kind = dict.tops.cardTitles.artists ?? "top artistas";
  const kindY = heroTop + 50;
  text(ctx, kind, M, kindY, { font: `800 56px ${f}`, color: p.accent, spacing: -56 * 0.03 });
  ctx.font = `800 56px ${f}`;
  ctx.letterSpacing = `${-56 * 0.03}px`;
  const kindW = ctx.measureText(kind).width;
  ctx.letterSpacing = "0px";
  text(ctx, ".", M + kindW + 2, kindY, { font: `800 56px ${f}`, color: p.ink });

  const maxName = ten ? 160 : 200;
  const nameSize = fitFontSize(ctx, lead.name, INNER, maxName, 80, (px) => `800 ${px}px ${f}`);
  const nameY = kindY + 14 + nameSize * 0.86;
  text(ctx, lead.name, M - 4, nameY, { font: `800 ${nameSize}px ${f}`, color: p.ink, maxWidth: INNER + 4, spacing: -nameSize * 0.05 });

  const statSize = ten ? 30 : 34;
  let y = nameY + 22 + statSize;
  if (o.showNumbers) {
    text(ctx, dict.units.plays(formatNumber(lead.playcount, o.lang), lead.playcount), M, y, {
      font: `700 ${statSize}px ${f}`,
      color: p.accent,
      maxWidth: INNER,
    });
    y += statSize * 1.35;
  }
  const pct = shareOfTotal(lead.playcount, d.periodTotal);
  if (pct !== null) {
    text(ctx, dict.tops.shareOfAll(pct), M, y, { font: `500 ${statSize}px ${f}`, color: p.ink, maxWidth: INNER });
  }

  drawRows(ctx, d.items.slice(1, o.count), lead.playcount, ten
    ? { top: 920, height: 88, image: "circle", imageSize: 68, rankSize: 28, nameSize: 40, detail: "none", detailSize: 0, barH: 8, barGap: 10, countSize: 30 }
    : { top: 1268, height: 116, image: "circle", imageSize: 92, rankSize: 32, nameSize: 50, detail: "none", detailSize: 0, barH: 10, barGap: 12, countSize: 34 }, o);
}

// ---------------- Álbuns e Músicas: capa ao lado do nome ----------------

function drawSideCard(ctx: Ctx, d: TopsCardData, o: TopsCardOptions, kind: "albums" | "tracks") {
  const p = o.palette;
  const f = o.font;
  const dict = DICTS[o.lang];
  const ten = o.count === 10;
  const sq = o.format !== "stories";
  const lead = d.items[0];
  if (!lead) return;

  drawHeader(ctx, d, o);
  drawTitle(ctx, dict.tops.cardTitles[kind] ?? kind, o);

  const top = sq ? 200 : 256;
  const side = sq ? (ten ? 236 : 300) : kind === "albums" ? 520 : ten ? 440 : 560;
  drawSquare(ctx, lead.image, M, top, side, 10, 1, true);

  // Texto ao lado da capa, alinhado pela base dela.
  const x = M + side + (sq ? 36 : 44);
  const w = RIGHT - x;
  const nameMax = sq ? (ten ? 52 : 60) : kind === "albums" ? 66 : ten ? 72 : 76;
  let nameSize = nameMax;
  let nameLines: string[] = [];
  const nameMin = sq ? 34 : 40;
  for (; nameSize >= nameMin; nameSize -= 2) {
    ctx.font = `800 ${nameSize}px ${f}`;
    const measure = measureWith(ctx);
    const words = lead.name.split(/\s+/);
    nameLines = wrapText(lead.name, w, sq ? 2 : 3, measure);
    const cut = nameLines.length > 0 && nameLines[nameLines.length - 1].endsWith("…") && !lead.name.endsWith("…");
    if (!cut && words.every((word) => measure(word) <= w)) break;
  }
  nameSize = Math.max(nameMin, nameSize);
  ctx.font = `800 ${nameSize}px ${f}`;
  nameLines = wrapText(lead.name, w, sq ? 2 : 3, measureWith(ctx));

  const statSize = sq ? 24 : 28;
  const stats: { s: string; c: string; weight: number }[] = [];
  if (o.showNumbers) stats.push({ s: dict.units.plays(formatNumber(lead.playcount, o.lang), lead.playcount), c: p.accent, weight: 700 });
  if (kind === "albums" && d.albumArtistSharePct && lead.detail) {
    stats.push({ s: dict.tops.shareOfArtist(d.albumArtistSharePct, lead.detail), c: p.ink, weight: 500 });
  }
  if (kind === "tracks") {
    const minutes = listenMinutes(lead.playcount, d.topDurationSec ?? null);
    if (minutes) {
      const { h, m } = hoursAndMinutes(minutes);
      stats.push({ s: dict.tops.listening(h, m), c: p.ink, weight: 500 });
    }
  }
  const eyebrowSize = sq ? 24 : 28;
  const artistSize = sq ? 28 : kind === "albums" ? 34 : 36;
  const nameLH = nameSize * 0.98;
  const blockH =
    eyebrowSize + 16 + nameLines.length * nameLH + (lead.detail ? 14 + artistSize : 0) + (stats.length ? 22 + stats.length * statSize * 1.4 : 0);
  let y = top + side - 8 - blockH;

  y += eyebrowSize;
  text(ctx, dict.tops.heroEyebrow[kind] ?? "", x, y, { font: `700 ${eyebrowSize}px ${f}`, color: p.accent, maxWidth: w });
  y += 16;
  for (const line of nameLines) {
    y += nameLH;
    text(ctx, line, x, y - nameSize * 0.14, { font: `800 ${nameSize}px ${f}`, color: p.ink, spacing: -nameSize * 0.045 });
  }
  if (lead.detail) {
    y += 14 + artistSize;
    text(ctx, lead.detail, x, y - artistSize * 0.12, { font: `500 ${artistSize}px ${f}`, color: p.inkSoft, maxWidth: w });
  }
  if (stats.length) y += 22;
  for (const st of stats) {
    y += statSize * 1.4;
    text(ctx, st.s, x, y - statSize * 0.3, { font: `${st.weight} ${statSize}px ${f}`, color: st.c, maxWidth: w });
  }

  const rest = d.items.slice(1, o.count);
  if (sq) {
    // Quadrado: as linhas dividem o espaço entre a capa e o rodapé.
    const rowsTop = top + side + (ten ? 26 : 34);
    const height = (SQ_BOTTOM - rowsTop) / Math.max(4, rest.length);
    const albums = kind === "albums";
    drawRows(ctx, rest, lead.playcount, ten
      ? { top: rowsTop, height, image: albums ? "square" : "none", imageSize: 42, rankSize: 24, nameSize: 28, detail: "inline", detailSize: 24, barH: 6, barGap: 8, countSize: 24 }
      : { top: rowsTop, height, image: albums ? "square" : "none", imageSize: 76, rankSize: 28, nameSize: 36, detail: "inline", detailSize: 26, barH: 8, barGap: 12, countSize: 30 }, o);
    return;
  }
  const rowsTop = top + side + (ten ? 50 : 60);
  if (kind === "albums") {
    drawRows(ctx, rest, lead.playcount, ten
      ? { top: rowsTop, height: 100, image: "square", imageSize: 76, rankSize: 28, nameSize: 40, detail: "inline", detailSize: 28, barH: 8, barGap: 12, countSize: 30 }
      : { top: rowsTop, height: 210, image: "square", imageSize: 150, rankSize: 32, nameSize: 50, detail: "below", detailSize: 30, barH: 10, barGap: 14, countSize: 36 }, o);
  } else {
    drawRows(ctx, rest, lead.playcount, ten
      ? { top: rowsTop, height: 112, image: "none", imageSize: 0, rankSize: 28, nameSize: 40, detail: "inline", detailSize: 28, barH: 8, barGap: 12, countSize: 30 }
      : { top: rowsTop, height: 206, image: "none", imageSize: 0, rankSize: 32, nameSize: 58, detail: "below", detailSize: 32, barH: 10, barGap: 16, countSize: 40 }, o);
  }
}

// ---------------- Gêneros: cartaz de letras ----------------

function joinNames(names: string[], lang: TopsCardOptions["lang"]): string {
  try {
    return new Intl.ListFormat(lang, { style: "long", type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

function drawGenres(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  const dict = DICTS[o.lang];
  drawHeader(ctx, d, o);
  drawTitle(ctx, dict.tops.cardTitles.genres ?? "top gêneros", o);

  const genres = d.genres.slice(0, 5);
  const wordX = M + 64;
  const wordW = RIGHT - wordX;
  // Cada gênero é um bloco: palavra, respiro, fotos e nomes, e um espaço maior até o próximo.
  const wordGap = 24;
  const whoH = 56;
  const rowGap = 62;
  const wordFactor = 1.0;
  const sizes = genreWordSizes(
    genres.map((g) => g.weight),
    { base: 100, range: 214, availH: 1750 - 292, extraPerRow: wordGap + whoH + rowGap, wordFactor },
  ).map((s, i) => fitFontSize(ctx, genres[i].name, wordW, s, 48, (px) => `800 ${px}px ${f}`));

  let y = 292;
  genres.forEach((g, i) => {
    const s = sizes[i];
    const base = y + s * 0.78;
    // Cada gênero na cor dele (as da Visão geral), ajustada para ler no fundo da paleta.
    const color = genreCardColor(i, p.room, p.ink);
    text(ctx, pad2(i + 1), M, y + s * 0.3, { font: `700 28px ${f}`, color });
    text(ctx, g.name, wordX - s * 0.04, base, {
      font: `800 ${s}px ${f}`,
      color,
      maxWidth: wordW + s * 0.04,
      spacing: -s * 0.055,
    });
    // Palavras sem letras que descem (g, j, p, q, y) não precisam do espaço de baixo.
    y += s * (/[gjpqy]/.test(g.name) ? wordFactor : 0.84) + wordGap;

    // Fotos sobrepostas e os nomes dos artistas que mais puxaram o gênero.
    const names = g.artists.slice(0, 3);
    const dia = 56;
    let cx = wordX + dia / 2;
    const cy = y + whoH / 2;
    names.forEach((name, k) => {
      drawCircle(ctx, g.artistImages[k] ?? null, cx, cy, dia, o, name, 4, color);
      cx += dia - 14;
    });
    const textX = names.length ? cx - dia / 2 + 14 + 20 : wordX;
    text(ctx, joinNames(names, o.lang), textX, cy + 10, {
      font: `500 28px ${f}`,
      color: p.inkSoft,
      maxWidth: RIGHT - textX,
    });
    y += whoH + rowGap;
  });
}

// ---------------- Quadrado ----------------

/** Artistas no Quadrado: a foto do nº 1 ocupa a coluna da esquerda e a lista fica à direita. */
function drawArtistsSquare(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  const dict = DICTS[o.lang];
  const ten = o.count === 10;
  const lead = d.items[0];
  if (!lead) return;
  const photoW = 450;

  drawFill(ctx, lead.image, 0, 0, photoW, HS, 0.25, o, lead.name);
  const side = ctx.createLinearGradient(0, 0, photoW, 0);
  side.addColorStop(0, hexAlpha(p.room, 0));
  side.addColorStop(0.6, hexAlpha(p.room, 0));
  side.addColorStop(1, p.room);
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, photoW + 1, HS);
  const down = ctx.createLinearGradient(0, 0, 0, HS);
  down.addColorStop(0, hexAlpha(p.room, 0.7));
  down.addColorStop(0.16, hexAlpha(p.room, 0));
  down.addColorStop(0.42, hexAlpha(p.room, 0));
  down.addColorStop(0.86, p.room);
  down.addColorStop(1, p.room);
  ctx.fillStyle = down;
  ctx.fillRect(0, 0, photoW + 1, HS);

  drawHeader(ctx, d, o);

  // Nome e números de baixo para cima, acima do rodapé.
  const textW = photoW - M + 20;
  const statSize = 26;
  const pct = shareOfTotal(lead.playcount, d.periodTotal);
  const stats: { s: string; c: string; weight: number }[] = [];
  if (o.showNumbers) stats.push({ s: dict.units.plays(formatNumber(lead.playcount, o.lang), lead.playcount), c: p.accent, weight: 700 });
  if (pct !== null) stats.push({ s: dict.tops.shareOfAll(pct), c: p.ink, weight: 500 });
  let y = 948 - (stats.length - 1) * statSize * 1.35;
  stats.forEach((st, i) => {
    text(ctx, st.s, M, y + i * statSize * 1.35, { font: `${st.weight} ${statSize}px ${f}`, color: st.c, maxWidth: textW });
  });
  const nameSize = fitFontSize(ctx, lead.name, textW, 112, 44, (px) => `800 ${px}px ${f}`);
  const nameY = y - (stats.length ? statSize + 18 : 0);
  text(ctx, lead.name, M - 3, nameY, { font: `800 ${nameSize}px ${f}`, color: p.ink, maxWidth: textW + 3, spacing: -nameSize * 0.05 });
  y = nameY - nameSize * 0.82 - 16;
  const kind = dict.tops.cardTitles.artists ?? "top artistas";
  text(ctx, kind, M, y, { font: `800 44px ${f}`, color: p.accent, spacing: -44 * 0.03 });
  ctx.font = `800 44px ${f}`;
  ctx.letterSpacing = `${-44 * 0.03}px`;
  const kindW = ctx.measureText(kind).width;
  ctx.letterSpacing = "0px";
  text(ctx, ".", M + kindW + 2, y, { font: `800 44px ${f}`, color: p.ink });

  const rest = d.items.slice(1, o.count);
  const listTop = ten ? 126 : 150;
  const height = (SQ_BOTTOM - listTop) / Math.max(4, rest.length);
  drawRows(ctx, rest, lead.playcount, ten
    ? { top: listTop, left: photoW + 30, height, image: "circle", imageSize: 56, rankSize: 24, nameSize: 30, detail: "none", detailSize: 0, barH: 6, barGap: 8, countSize: 24 }
    : { top: listTop, left: photoW + 30, height, image: "circle", imageSize: 84, rankSize: 28, nameSize: 38, detail: "none", detailSize: 0, barH: 10, barGap: 12, countSize: 30 }, o);
}

/** Gêneros no Quadrado: a palavra à esquerda (tamanho = peso) e, ao lado, quem mais puxou o gênero. */
function drawGenresSquare(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const p = o.palette;
  const f = o.font;
  const dict = DICTS[o.lang];
  drawHeader(ctx, d, o);
  drawTitle(ctx, dict.tops.cardTitles.genres ?? "top gêneros", o);

  const genres = d.genres.slice(0, 5);
  const listTop = 214;
  const rowGap = 46;
  const whoW = 420;
  const whoX = RIGHT - whoW;
  const wordX = M + 52;
  const wordW = whoX - 32 - wordX;
  const minRow = 64;
  const sizes = genreWordSizes(
    genres.map((g) => g.weight),
    { base: 70, range: 170, availH: SQ_BOTTOM - 10 - listTop, extraPerRow: rowGap, wordFactor: 0.86 },
  ).map((s, i) => fitFontSize(ctx, genres[i].name, wordW, s, 40, (px) => `800 ${px}px ${f}`));

  let y = listTop;
  genres.forEach((g, i) => {
    const s = sizes[i];
    const desc = /[gjpqy]/.test(g.name);
    const rowH = Math.max(minRow, s * (desc ? 0.9 : 0.76));
    const base = y + s * 0.74 + Math.max(0, (rowH - s * (desc ? 0.9 : 0.76)) / 2);
    const color = genreCardColor(i, p.room, p.ink);
    text(ctx, pad2(i + 1), M, y + 26, { font: `700 24px ${f}`, color });
    text(ctx, g.name, wordX - s * 0.04, base, {
      font: `800 ${s}px ${f}`,
      color,
      maxWidth: wordW + s * 0.04,
      spacing: -s * 0.055,
    });

    // Fotos e nomes no meio da altura das letras.
    const mid = base - s * 0.36;
    const names = g.artists.slice(0, 3);
    const dia = 44;
    let cx = whoX + dia / 2;
    names.forEach((name, k) => {
      drawCircle(ctx, g.artistImages[k] ?? null, cx, mid, dia, o, name, 3, color);
      cx += dia - 12;
    });
    const tx = names.length ? cx - dia / 2 + 12 + 16 : whoX;
    ctx.font = `500 24px ${f}`;
    const lines = wrapText(joinNames(names, o.lang), RIGHT - tx, 2, measureWith(ctx));
    const lh = 29;
    const firstY = mid + 8 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, k) => {
      text(ctx, line, tx, firstY + k * lh, { font: `500 24px ${f}`, color: p.inkSoft, maxWidth: RIGHT - tx });
    });

    y += rowH + rowGap;
  });
}
