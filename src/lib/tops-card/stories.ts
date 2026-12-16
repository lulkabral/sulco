import { vinyl } from "@/lib/recap/layouts/turntable";
import { DICTS } from "@/i18n";
import { formatNumber } from "@/lib/format";
import { listenMinutes } from "@/lib/artist-profile";
import { cover, fitFontSize, hexAlpha, measureWith, roundRect, text, type Ctx } from "@/lib/recap/helpers";
import { contrastRatio, hexToRgb, rgbToHsl, type Palette } from "@/lib/recap/palettes";
import { bestOn, mixHex } from "@/lib/recap/press-palettes";
import { wrapText } from "@/lib/canvas/text";
import { shortTitle } from "@/lib/recap/short-title";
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

  if (options.kind !== "genres") drawRanking(ctx, data, options);
  else if (square) drawGenresSquare(ctx, data, options);
  else drawGenres(ctx, data, options);
  drawFooter(ctx, square ? FOOTER_SQUARE : FOOTER, options);
}

// ---------------- peças comuns ----------------

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Topo: @usuário à esquerda e o período numa pílula na cor de destaque, à direita. */
function drawHeader(ctx: Ctx, d: TopsCardData, o: TopsCardOptions, ink?: string) {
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
      color: ink ?? p.ink,
      maxWidth: INNER - pillW - 32,
    });
  }
}

/** Título grande ("top álbuns.") com o ponto na cor de destaque. */
function drawTitle(ctx: Ctx, label: string, o: TopsCardOptions, ink?: string) {
  const f = o.font;
  const sq = o.format !== "stories";
  const size = sq ? 76 : 96;
  const y = sq ? 164 : 210;
  const spacing = -size * 0.045;
  text(ctx, label, M - 2, y, { font: `800 ${size}px ${f}`, color: ink ?? o.palette.ink, spacing });
  ctx.font = `800 ${size}px ${f}`;
  ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(label).width;
  ctx.letterSpacing = "0px";
  // Em cima da foto (escurecida no topo), o ponto fica branco se o destaque for escuro demais.
  const dot = ink && contrastRatio(o.palette.accent, "#000000") < 4 ? ink : o.palette.accent;
  text(ctx, ".", M - 2 + w + 2, y, { font: `800 ${size}px ${f}`, color: dot });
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

// ---------------- Artistas, Músicas e Álbuns (desenho de 16/12/2026) ----------------
// Artistas: "capa de revista" (foto do nº 1 em duotom de ponta a ponta, nome enorme, 2 em diante em
// barras do tamanho dos plays com o nome dentro). Músicas: "rolo de filme" (tira de filme com as capas
// e o texto ao lado). Álbuns: "parede de capas" (nº 1 grande, os outros em volta e o vinil do nº 1).

const WHITE = "#FFFFFF";
const FILM_EDGE = "#F2B33D";

function isGray(hex: string): boolean {
  return rgbToHsl(hexToRgb(hex)).s < 0.2;
}

function lightBg(p: Palette): boolean {
  return contrastRatio(p.room, "#000000") > contrastRatio(p.room, WHITE);
}

/** Foto em duotom: preto e branco tingido com a cor de destaque (só preto e branco se o destaque for cinza). */
function duotone(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, o: TopsCardOptions, letter: string) {
  const p = o.palette;
  drawFill(ctx, img, x, y, w, h, 0.22, o, letter);
  if (!img || img.naturalWidth === 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalCompositeOperation = "saturation";
  ctx.fillStyle = "#808080";
  ctx.fillRect(x, y, w, h);
  if (!isGray(p.accent)) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = mixHex(p.accent, WHITE, 0.25);
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  // Escurece o topo (texto branco por cima) e funde o pé da foto no fundo.
  let g = ctx.createLinearGradient(0, y, 0, y + h * 0.32);
  g.addColorStop(0, "rgba(0,0,0,0.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h * 0.32);
  g = ctx.createLinearGradient(0, y + h * 0.62, 0, y + h);
  g.addColorStop(0, hexAlpha(p.room, 0));
  g.addColorStop(1, p.room);
  ctx.fillStyle = g;
  ctx.fillRect(x, y + h * 0.62, w, h * 0.38 + 1);
}

/** Barra do tamanho dos plays com a foto e o nome dentro; o nome muda de cor onde a barra acaba. */
function nameBar(ctx: Ctx, item: TopsCardItem, lead: number, x0: number, y: number, h: number, o: TopsCardOptions, size: number) {
  const p = o.palette;
  const full = RIGHT - x0;
  const min = Math.min(full, h * 4.2);
  const w = Math.max(min, (full * item.playcount) / Math.max(1, lead));
  const onFill = bestOn(p.accent, [p.room, p.ink]);
  ctx.fillStyle = p.card;
  roundRect(ctx, x0, y, full, h, h / 2);
  ctx.fill();
  ctx.fillStyle = p.accent;
  roundRect(ctx, x0, y, w, h, h / 2);
  ctx.fill();
  drawCircle(ctx, item.image, x0 + h / 2, y + h / 2, h - 14, o, item.name.slice(0, 1));
  const tx = x0 + h + 14;
  const base = y + h / 2 + size * 0.36;
  const count = o.showNumbers ? formatNumber(item.playcount, o.lang) : "";
  const numFont = `700 ${Math.round(size * 0.76)}px ${o.font}`;
  ctx.font = numFont;
  const numW = count ? ctx.measureText(count).width + 28 : 0;
  const max = RIGHT - tx - numW - 20;
  const font = `800 ${size}px ${o.font}`;
  for (const [cx, cw, color] of [[x0, w, onFill], [x0 + w, full - w, p.ink]] as const) {
    if (cw <= 0) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, y, cw, h);
    ctx.clip();
    text(ctx, item.name, tx, base, { font, color, maxWidth: max, spacing: -size * 0.03 });
    if (count) text(ctx, count, RIGHT - 28, y + h / 2 + size * 0.28, { font: numFont, color, align: "right" });
    ctx.restore();
  }
}

function drawArtists(ctx: Ctx, d: TopsCardData, lead: TopsCardItem, rest: TopsCardItem[], o: TopsCardOptions) {
  const p = o.palette;
  const dict = DICTS[o.lang];
  const square = o.format === "square";
  const ten = o.count === 10;
  // Altura da foto e a lista embaixo, por formato e tamanho do top.
  const ph = square ? (ten ? 420 : 560) : ten ? 900 : 1160;
  duotone(ctx, lead.image, 0, 0, W, ph, o, lead.name.slice(0, 1));
  drawHeader(ctx, d, o, WHITE);
  drawTitle(ctx, dict.tops.cardTitles.artists, o, WHITE);

  const big = square ? (ten ? 104 : 130) : ten ? 170 : 210;
  const size = fitFontSize(ctx, lead.name, INNER + 10, big, 56, px => `800 ${px}px ${o.font}`);
  text(ctx, lead.name, M - 4, ph - (square ? 14 : 20), {
    font: `800 ${size}px ${o.font}`, color: p.ink, spacing: -size * 0.055, maxWidth: INNER + 10,
  });
  const small = square ? 26 : 32;
  const statsY = ph + (square ? 34 : 52);
  if (o.showNumbers) {
    const parts: [string, string, number][] = [[dict.units.plays(formatNumber(lead.playcount, o.lang), lead.playcount), p.ink, 700]];
    const pct = shareOfTotal(lead.playcount, d.periodTotal);
    if (pct !== null) parts.push([dict.tops.shareOfAll(pct), p.inkSoft, 500]);
    let x = M;
    parts.forEach(([value, color, weight], i) => {
      const font = `${weight} ${small}px ${o.font}`;
      ctx.font = font;
      if (i > 0) {
        text(ctx, "·", x + 20, statsY, { font, color: p.inkSoft });
        x += 20 + ctx.measureText("·").width + 20;
      }
      text(ctx, value, x, statsY, { font, color, maxWidth: RIGHT - x });
      ctx.font = font;
      x += ctx.measureText(value).width;
    });
  }

  const top = statsY + (square ? 32 : 64);
  const bottom = square ? SQ_BOTTOM - 10 : 1740;
  const step = (bottom - top) / rest.length;
  const barH = Math.min(square ? 66 : 88, step - (square ? 12 : 22));
  const nameSize = Math.round(barH * 0.48);
  const x0 = M + (square ? 52 : 64);
  rest.forEach((item, i) => {
    const y = top + i * step;
    text(ctx, pad2(item.rank), M, y + barH / 2 + nameSize * 0.3, { font: `700 ${Math.round(nameSize * 0.72)}px ${o.font}`, color: p.inkSoft });
    nameBar(ctx, item, lead.playcount, x0, y, barH, o, nameSize);
  });
}

/**
 * Cor da tira de filme: escura nos fundos claros e um tom mais escuro do fundo nos coloridos. Nos
 * fundos quase pretos (Preto, Noite...) o escuro sumiria, então o filme clareia na direção do texto.
 */
export function filmColor(p: Palette): string {
  if (lightBg(p)) return "#1B1917";
  const darker = mixHex(p.room, "#000000", 0.5);
  if (contrastRatio(darker, p.room) >= 1.35) return darker;
  return mixHex(p.room, p.ink, 0.17);
}

/** Uma coluna de rolo de filme: a tira com as capas à esquerda e o texto de cada música ao lado. */
function filmColumn(ctx: Ctx, d: TopsCardData, items: TopsCardItem[], x: number, colW: number, top: number, bottom: number, o: TopsCardOptions, big: boolean) {
  const p = o.palette;
  const dict = DICTS[o.lang];
  const step = (bottom - top) / items.length;
  const s = Math.round(Math.min(230, step - 54));
  const holeW = Math.max(18, Math.round(s * 0.13));
  const sw = s + holeW * 2 + 40;
  ctx.fillStyle = filmColor(p);
  ctx.fillRect(x, top, sw, bottom - top);
  ctx.fillStyle = p.room;
  const holeH = holeW * 1.25;
  for (let y = top + 18; y < bottom - holeH; y += holeH * 1.55) {
    roundRect(ctx, x + 10, y, holeW, holeH, 5);
    ctx.fill();
    roundRect(ctx, x + sw - 10 - holeW, y, holeW, holeH, 5);
    ctx.fill();
  }
  const fx = x + (sw - s) / 2;
  const tx = x + sw + (big ? 44 : 28);
  const tw = x + colW - tx;
  const edge = Math.max(16, Math.round(s * 0.088));
  items.forEach((item, i) => {
    const y = top + 22 + i * step;
    ctx.fillStyle = "#000000";
    ctx.fillRect(fx - 5, y - 5, s + 10, s + 10);
    drawFill(ctx, item.image, fx, y, s, s, 0.5, o, item.name.slice(0, 1));
    const edgeFont = `700 ${edge}px ${o.font}`;
    text(ctx, `${pad2(item.rank)} ▸`, fx, y + s + edge * 1.65, { font: edgeFont, color: FILM_EDGE, spacing: edge * 0.15 });
    if (o.showNumbers) text(ctx, `${formatNumber(item.playcount, o.lang)}×`, fx + s, y + s + edge * 1.65, { font: edgeFont, color: FILM_EDGE, align: "right" });

    const first = item.rank === 1;
    // O tamanho do nome acompanha a altura da linha (no Top 10 e no Quadrado as linhas são mais baixas).
    const cap = big ? (first ? 56 : 42) : first ? 34 : 30;
    const size = Math.round(Math.min(cap, step * (first ? 0.3 : 0.26)));
    const lh = size * 1.08;
    ctx.font = `800 ${size}px ${o.font}`;
    const lines = wrapText(shortTitle(item.name), tw, 2, measureWith(ctx));
    const sub = Math.max(18, Math.round(size * (first ? 0.54 : 0.66)));
    const blockH = lines.length * lh + sub * 1.5;
    const y0 = y + s / 2 - blockH / 2 + size * 0.8;
    lines.forEach((line, k) => text(ctx, line, tx, y0 + k * lh, { font: `800 ${size}px ${o.font}`, color: p.ink, maxWidth: tw, spacing: -size * 0.035 }));
    let detail = item.detail ?? "";
    if (first && o.showNumbers) {
      const minutes = listenMinutes(item.playcount, d.topDurationSec ?? null);
      if (minutes) {
        const { h, m } = hoursAndMinutes(minutes);
        detail = [detail, dict.tops.listening(h, m)].filter(Boolean).join(" · ");
      }
    }
    text(ctx, detail, tx, y0 + (lines.length - 1) * lh + sub * 1.5, { font: `500 ${sub}px ${o.font}`, color: p.inkSoft, maxWidth: tw });
    if (i < items.length - 1) {
      ctx.fillStyle = hexAlpha(p.ink, 0.14);
      ctx.fillRect(tx, top + (i + 1) * step - 4, tw, 2);
    }
  });
}

function drawTracks(ctx: Ctx, d: TopsCardData, items: TopsCardItem[], o: TopsCardOptions) {
  const dict = DICTS[o.lang];
  const square = o.format === "square";
  drawHeader(ctx, d, o);
  drawTitle(ctx, dict.tops.cardTitles.tracks, o);
  const top = square ? 200 : 268;
  const bottom = square ? SQ_BOTTOM : 1750;
  if (square && items.length > 5) {
    const colW = (W - 56 * 2 - 32) / 2;
    filmColumn(ctx, d, items.slice(0, 5), 56, colW, top, bottom, o, false);
    filmColumn(ctx, d, items.slice(5), 56 + colW + 32, colW, top, bottom, o, false);
  } else {
    filmColumn(ctx, d, items, 56, RIGHT - 56, top, bottom, o, true);
  }
}

/** Capa "pendurada": com sombra, sem número por cima. */
function wallCover(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, s: number, o: TopsCardOptions, letter: string) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#000000";
  ctx.fillRect(x, y, s, s);
  ctx.restore();
  drawFill(ctx, img, x, y, s, s, 0.5, o, letter);
}

/** Vinil do nº 1, com a capa no selo, ocupando um espaço da parede. */
function wallVinyl(ctx: Ctx, lead: TopsCardItem, x: number, y: number, s: number, o: TopsCardOptions) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  const r = s / 2 - 6;
  vinyl(ctx, cx, cy, r, o.vinylColor ?? null);
  const lr = r * 0.36;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, lr, 0, Math.PI * 2);
  ctx.clip();
  drawFill(ctx, lead.image, cx - lr, cy - lr, lr * 2, lr * 2, 0.5, o, lead.name.slice(0, 1));
  ctx.restore();
  ctx.fillStyle = o.palette.room;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(5, r * 0.03), 0, Math.PI * 2);
  ctx.fill();
}

/** Legenda do álbum do período: rótulo, nome, artista e números. */
function albumLegend(ctx: Ctx, d: TopsCardData, lead: TopsCardItem, x: number, y: number, w: number, o: TopsCardOptions, sizes: { label: number; name: number; sub: number; lines: number }) {
  const p = o.palette;
  const dict = DICTS[o.lang];
  text(ctx, dict.overview.albumOfPeriod.toUpperCase(), x, y, { font: `700 ${sizes.label}px ${o.font}`, color: p.accent, spacing: sizes.label * 0.16, maxWidth: w });
  ctx.font = `800 ${sizes.name}px ${o.font}`;
  const lines = wrapText(lead.name, w, sizes.lines, measureWith(ctx));
  const lh = sizes.name * 1.02;
  lines.forEach((line, i) => text(ctx, line, x - 3, y + sizes.name * 1.05 + i * lh, {
    font: `800 ${sizes.name}px ${o.font}`, color: p.ink, spacing: -sizes.name * 0.045, maxWidth: w,
  }));
  let yy = y + sizes.name * 1.05 + (lines.length - 1) * lh + sizes.sub * 1.6;
  const stats = [lead.detail ?? ""];
  if (o.showNumbers) {
    stats.push(dict.units.plays(formatNumber(lead.playcount, o.lang), lead.playcount));
    if (d.albumArtistSharePct && lead.detail) stats.push(dict.tops.shareOfArtist(d.albumArtistSharePct, lead.detail));
  }
  const oneLine = w > 600;
  if (oneLine) {
    text(ctx, stats.filter(Boolean).join("  ·  "), x, yy, { font: `500 ${sizes.sub}px ${o.font}`, color: p.inkSoft, maxWidth: w });
  } else {
    stats.filter(Boolean).forEach((s, i) => text(ctx, s, x, yy + i * sizes.sub * 1.3, { font: `500 ${sizes.sub}px ${o.font}`, color: p.inkSoft, maxWidth: w }));
    yy += (stats.filter(Boolean).length - 1) * sizes.sub * 1.3;
  }
  return yy;
}

/** Os outros álbuns em linhas: miniatura, posição, plays e nome. */
function albumRows(ctx: Ctx, items: TopsCardItem[], x: number, y: number, w: number, cols: number, rowH: number, thumb: number, o: TopsCardOptions) {
  const p = o.palette;
  const gap = 32;
  const colW = (w - gap * (cols - 1)) / cols;
  const meta = Math.round(thumb * 0.3);
  const name = Math.round(thumb * 0.42);
  items.forEach((item, i) => {
    const cx = x + (i % cols) * (colW + gap);
    const cy = y + Math.floor(i / cols) * rowH;
    cover(ctx, item.image, cx, cy, thumb, thumb, 4, item.rank);
    const tx = cx + thumb + 16;
    const label = o.showNumbers ? `${pad2(item.rank)}  ·  ${formatNumber(item.playcount, o.lang)}` : pad2(item.rank);
    text(ctx, label, tx, cy + thumb * 0.36, { font: `700 ${meta}px ${o.font}`, color: p.accent, spacing: 1.5 });
    text(ctx, item.name, tx, cy + thumb * 0.84, { font: `800 ${name}px ${o.font}`, color: p.ink, maxWidth: colW - thumb - 16, spacing: -name * 0.02 });
  });
}

function drawAlbums(ctx: Ctx, d: TopsCardData, lead: TopsCardItem, rest: TopsCardItem[], o: TopsCardOptions) {
  const dict = DICTS[o.lang];
  const square = o.format === "square";
  const ten = o.count === 10;
  drawHeader(ctx, d, o);
  drawTitle(ctx, dict.tops.cardTitles.albums, o);
  const g = 16;
  const letter = (it: TopsCardItem) => it.name.slice(0, 1);

  if (!square && !ten) {
    // Stories Top 5: nº 1 grande, 2 e 3 na coluna ao lado, 4, 5 e o vinil embaixo.
    const big = 616, sm = (big - g) / 2, x = M, y = 276;
    wallCover(ctx, lead.image, x, y, big, o, letter(lead));
    const spots = [[x + big + g, y], [x + big + g, y + sm + g], [x, y + big + g], [x + sm + g, y + big + g]];
    rest.forEach((it, i) => spots[i] && wallCover(ctx, it.image, spots[i][0], spots[i][1], sm, o, letter(it)));
    wallVinyl(ctx, lead, x + big + g, y + big + g, sm, o);
    const legendY = y + big + g + sm + 110;
    const end = albumLegend(ctx, d, lead, M, legendY, INNER, o, { label: 24, name: 74, sub: 28, lines: 1 });
    albumRows(ctx, rest, M, end + 52, INNER, 2, 92, 64, o);
    return;
  }

  if (!square) {
    // Stories Top 10: nº 1 grande e 2 e 3 ao lado; 4 a 10 em duas fileiras de quatro, com o vinil no fim.
    const big = 616, sm = (big - g) / 2, x = M, y = 276;
    const tiny = (INNER - g * 3) / 4;
    wallCover(ctx, lead.image, x, y, big, o, letter(lead));
    wallCover(ctx, rest[0]?.image ?? null, x + big + g, y, sm, o, rest[0] ? letter(rest[0]) : "");
    if (rest[1]) wallCover(ctx, rest[1].image, x + big + g, y + sm + g, sm, o, letter(rest[1]));
    const gridY = y + big + g;
    rest.slice(2).forEach((it, i) => wallCover(ctx, it.image, x + (i % 4) * (tiny + g), gridY + Math.floor(i / 4) * (tiny + g), tiny, o, letter(it)));
    wallVinyl(ctx, lead, x + 3 * (tiny + g), gridY + tiny + g, tiny, o);
    const legendY = gridY + 2 * tiny + g + 76;
    const end = albumLegend(ctx, d, lead, M, legendY, INNER, o, { label: 22, name: 60, sub: 26, lines: 1 });
    albumRows(ctx, rest, M, end + 34, INNER, 3, 70, 52, o);
    return;
  }

  if (!ten) {
    // Quadrado Top 5: a parede à esquerda e a legenda à direita.
    const big = 440, sm = (big - g) / 2, x = M, y = 206;
    wallCover(ctx, lead.image, x, y, big, o, letter(lead));
    const spots = [[x + big + g, y], [x + big + g, y + sm + g], [x, y + big + g], [x + sm + g, y + big + g]];
    rest.forEach((it, i) => spots[i] && wallCover(ctx, it.image, spots[i][0], spots[i][1], sm, o, letter(it)));
    wallVinyl(ctx, lead, x + big + g, y + big + g, sm, o);
    const lx = x + big + g + sm + 44;
    const lw = RIGHT - lx;
    const end = albumLegend(ctx, d, lead, lx, y + 22, lw, o, { label: 18, name: 44, sub: 22, lines: 3 });
    albumRows(ctx, rest, lx, Math.max(end + 40, y + 380), lw, 1, 70, 52, o);
    return;
  }

  // Quadrado Top 10: nº 1 grande e 2 a 7 em duas fileiras ao lado; 8, 9, 10 e o vinil embaixo, com a legenda.
  const sm = 168, big = sm * 2 + g, x = M, y = 206;
  wallCover(ctx, lead.image, x, y, big, o, letter(lead));
  rest.slice(0, 6).forEach((it, i) => wallCover(ctx, it.image, x + big + g + (i % 3) * (sm + g), y + Math.floor(i / 3) * (sm + g), sm, o, letter(it)));
  const rowY = y + big + g;
  rest.slice(6).forEach((it, i) => wallCover(ctx, it.image, x + i * (sm + g), rowY, sm, o, letter(it)));
  wallVinyl(ctx, lead, x + 3 * (sm + g), rowY, sm, o);
  albumLegend(ctx, d, lead, M, rowY + sm + 56, INNER, o, { label: 20, name: 52, sub: 24, lines: 1 });
}

function drawRanking(ctx: Ctx, d: TopsCardData, o: TopsCardOptions) {
  const items = d.items.slice(0, o.count);
  const [lead, ...rest] = items;
  if (!lead) return;
  if (o.kind === "artists") drawArtists(ctx, d, lead, rest, o);
  else if (o.kind === "tracks") drawTracks(ctx, d, items, o);
  else drawAlbums(ctx, d, lead, rest, o);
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
