// Formato "Prensagem" (16/12/2026): a contracapa do Beatback adaptada ao recap. O período
// grande como um logo ("30 dias."), o vinil manchado com as cores das capas (o mesmo gerador
// do Beatback, um desenho por pessoa e período), o selo de papel com os minutos, a capa do nº 1
// na frente, o adesivo do gênero nº 1 e as duas listas.

import { DICTS } from "@/i18n";
import { BB } from "@/lib/beatback/story-themes";
import { pressingNumber } from "@/lib/beatback/player";
import { drawPressedVinyl, yearVinylRecipe, type PressedVinylRecipe } from "@/lib/beatback/vinyl-splatter";
import { formatNumber, formatPlays } from "@/lib/format";
import { sampleCoverRgb } from "@/lib/vinyl-color";
import type { RecapData, RecapListItem, RecapOptions } from "../draw";
import { cover, eyebrow, fitFontSize, footer, hexAlpha, INNER, M, text, W, type Ctx } from "../helpers";
import { showsItemPlays, wantsMinutes } from "../numbers";
import { rgbToHex } from "../palettes";
import { bestOn, popColor } from "../press-palettes";
import { shortTitle } from "../short-title";
import { paperLabel, subWithPlays } from "./turntable";

// Medidas do protótipo (docs/prototipo-recap): 1 unidade = 1% da largura.
const U = W / 100;

/**
 * Dois pôsteres, como na contracapa do Beatback: "Prensagem" (o disco ao lado da capa, o
 * período em cima) e "Selo" (o disco bem grande vindo de cima, o período embaixo).
 */
export function drawPress(ctx: Ctx, d: RecapData, o: RecapOptions) {
  if (o.pressStyle === "seal") drawSeal(ctx, d, o);
  else drawPressing(ctx, d, o);
  footer(ctx, o.palette, o.font);
}

function drawPressing(ctx: Ctx, d: RecapData, o: RecapOptions) {
  const f = o.font;
  const p = o.palette;
  const c = DICTS[o.lang].canvas;
  const pop = popOn(p.room, p.ink, popColor(p));

  // Linha de cima: Recap e o @ à esquerda, o número de prensagem à direita.
  eyebrow(ctx, f, c.press.number(pressingNumber(d.username)), M + INNER, 96, p.accent, 440, "right");
  eyebrow(ctx, f, whoText(d, o), M, 96, p.accent, INNER - 470);

  const base = periodWord(ctx, d, o, 12 * U, 227, pop);
  eyebrow(ctx, f, d.dateText, M, base + 58, p.inkSoft, 52 * U);

  const cx = 64.5 * U;
  const cy = 67.5 * U;
  const r = 29 * U;
  strobe(ctx, cx, cy, 31.4 * U, 84, pop, 1);
  strobe(ctx, cx, cy, 33.8 * U, 92, p.ink, 0.45);
  discWithLabel(ctx, d, o, cx, cy, r);
  frontCover(ctx, d.covers[0] ?? null, 5.5 * U, 43 * U, 48 * U, -3);
  genreSticker(ctx, d, o, 2 * U, 36.5 * U, 18 * U, -12, pop);

  albumBlock(ctx, d, o, 1182, true);
  lists(ctx, d, o, 1384, 72);
}

function drawSeal(ctx: Ctx, d: RecapData, o: RecapOptions) {
  const f = o.font;
  const p = o.palette;
  const c = DICTS[o.lang].canvas;
  const pop = popOn(p.room, p.ink, popColor(p));

  // O disco bem grande, com o centro no meio da largura e saindo pelo topo.
  discWithLabel(ctx, d, o, 50 * U, 31 * U, 57 * U);
  frontCover(ctx, d.covers[0] ?? null, 7 * U, 57 * U, 33 * U, -6);
  genreSticker(ctx, d, o, 30.5 * U, 80.5 * U, 16.5 * U, 10, pop);

  // O álbum, com o número de prensagem à direita.
  eyebrow(ctx, f, c.press.number(pressingNumber(d.username)), M + INNER, 1050, p.accent, 360, "right");
  albumBlock(ctx, d, o, 1050, false);

  // O período como logo, e embaixo o Recap, o @ e as datas.
  const base = periodWord(ctx, d, o, 1168, 210, pop);
  eyebrow(ctx, f, `${whoText(d, o)}  ·  ${d.dateText}`, M, base + 54, p.inkSoft, INNER);

  lists(ctx, d, o, base + 130, 62);
}

function whoText(d: RecapData, o: RecapOptions): string {
  const c = DICTS[o.lang].canvas;
  return o.showUsername === false ? c.recapAnon : c.recapOf(d.username);
}

/** "30 dias." com o ponto na cor viva; `top` é o topo das letras. Devolve a linha de base. */
function periodWord(ctx: Ctx, d: RecapData, o: RecapOptions, top: number, max: number, pop: string): number {
  const f = o.font;
  const word = d.pressWord ?? d.title;
  const size = fitFontSize(ctx, `${word}.`, 88 * U, max, 96, (px) => `800 ${px}px ${f}`);
  const base = top + size * 0.78;
  const spacing = -size * 0.07;
  text(ctx, word, 6 * U, base, { font: `800 ${size}px ${f}`, color: o.palette.ink, spacing });
  ctx.font = `800 ${size}px ${f}`;
  ctx.letterSpacing = `${spacing}px`;
  const wordW = ctx.measureText(word).width;
  ctx.letterSpacing = "0px";
  text(ctx, ".", 6 * U + wordW, base, { font: `800 ${size}px ${f}`, color: pop, spacing });
  return base;
}

/** O vinil manchado (cores das capas, semente usuário-período) com o selo de papel no meio. */
function discWithLabel(ctx: Ctx, d: RecapData, o: RecapOptions, cx: number, cy: number, r: number) {
  const p = o.palette;
  const c = DICTS[o.lang].canvas;
  const recipe = yearVinylRecipe(coverColors(d.covers), d.seed ?? `${d.username}-${d.title}`);
  ctx.drawImage(vinylBitmap(recipe, Math.round(r * 2 * ctx.getTransform().a)), cx - r, cy - r, r * 2, r * 2);
  const minutes = wantsMinutes(o.numbers) && d.minutes ? d.minutes : null;
  const scrobbles = !minutes && showsItemPlays(o.numbers) ? d.total : null;
  const units = DICTS[o.lang].units;
  paperLabel(
    ctx,
    o.font,
    cx,
    cy,
    r * 0.335,
    p.accent,
    p.accentInk,
    minutes ? formatNumber(minutes, o.lang) : scrobbles ? formatNumber(scrobbles, o.lang) : d.shortTag,
    minutes ? units.minutes : scrobbles ? units.scrobbles : "",
    c.vinylLabel.top,
    c.vinylLabel.bottom,
  );
}

/** A capa do nº 1, girada no centro, com sombra. */
function frontCover(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, side: number, deg: number) {
  ctx.save();
  ctx.translate(x + side / 2, y + side / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.shadowColor = "rgba(0,0,0,0.48)";
  ctx.shadowBlur = 5.5 * U;
  ctx.shadowOffsetX = 1.2 * U;
  ctx.shadowOffsetY = 2.2 * U;
  ctx.fillStyle = "#000";
  ctx.fillRect(-side / 2, -side / 2, side, side);
  ctx.shadowColor = "transparent";
  cover(ctx, img, -side / 2, -side / 2, side, side, 0, 0);
  ctx.restore();
}

/** Adesivo do gênero nº 1 (só quando já se sabe). */
function genreSticker(ctx: Ctx, d: RecapData, o: RecapOptions, x: number, y: number, w: number, deg: number, pop: string) {
  const genre = d.genres?.[0];
  if (!genre) return;
  const p = o.palette;
  sticker(ctx, o.font, DICTS[o.lang].canvas.press.genre, genre, x, y, w, deg, pop, bestOn(pop, [p.room, p.ink, BB.preto, BB.creme]));
}

/**
 * O álbum do período: rótulo, nome e artista. Com "Os dois", os minutos vão no selo e os
 * scrobbles à direita do rótulo (`withTotal`; no Selo, ali fica o número de prensagem).
 */
function albumBlock(ctx: Ctx, d: RecapData, o: RecapOptions, y: number, withTotal: boolean) {
  const album = d.albums[0];
  if (!album) return;
  const f = o.font;
  const p = o.palette;
  const both = wantsMinutes(o.numbers) && showsItemPlays(o.numbers) && d.minutes;
  const right = withTotal && both ? `${formatNumber(d.total, o.lang)} ${DICTS[o.lang].units.scrobbles}` : "";
  if (right) eyebrow(ctx, f, right, M + INNER, y, p.inkSoft, 360, "right");
  eyebrow(ctx, f, d.albumHeading, M, y, p.accent, right || !withTotal ? INNER - 400 : INNER);
  const name = shortTitle(album.name);
  const nameSize = fitFontSize(ctx, name, INNER, 52, 38, (px) => `800 ${px}px ${f}`);
  text(ctx, name, M, y + 60, { font: `800 ${nameSize}px ${f}`, color: p.ink, maxWidth: INNER, spacing: -1.5 });
  const plays = showsItemPlays(o.numbers) ? formatPlays(album.playcount, o.lang) : null;
  subWithPlays(ctx, f, album.artist ?? null, plays, M, y + 104, INNER, 28, p.inkSoft, p.accent);
}

/** As duas listas, só os nomes. */
function lists(ctx: Ctx, d: RecapData, o: RecapOptions, y: number, step: number) {
  const c = DICTS[o.lang].canvas;
  const gap = 60;
  const colW = (INNER - gap) / 2;
  list(ctx, o, c.inYourHead, d.artists.slice(0, 5), M, y, colW, step);
  list(ctx, o, c.onRepeat, d.tracks.slice(0, 5), M + colW + gap, y, colW, step);
}

/** A cor viva, se for igual à do texto, vira o rosa (ou o cobalto, no fundo rosa). */
function popOn(room: string, ink: string, pop: string): string {
  if (pop.toUpperCase() !== ink.toUpperCase()) return pop;
  return room.toUpperCase() === BB.rosa ? BB.cobalto : BB.rosa;
}

function strobe(ctx: Ctx, cx: number, cy: number, r: number, n: number, color: string, alpha: number) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const g = (i / n) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + r * Math.cos(g), cy + r * Math.sin(g), 0.42 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function list(ctx: Ctx, o: RecapOptions, title: string, items: RecapListItem[], x: number, top: number, w: number, step: number) {
  const f = o.font;
  const p = o.palette;
  eyebrow(ctx, f, title, x, top, p.accent, w);
  items.forEach((item, i) => {
    const y = top + 70 + i * step;
    const rank = String(i + 1);
    text(ctx, rank, x, y - 6, { font: `600 26px ${f}`, color: hexAlpha(p.ink, 0.5) });
    ctx.font = `600 26px ${f}`;
    const rw = ctx.measureText(rank).width + 18;
    text(ctx, shortTitle(item.name), x + rw, y, { font: `800 40px ${f}`, color: p.ink, maxWidth: w - rw, spacing: -1.2 });
  });
}

function sticker(ctx: Ctx, f: string, label: string, genre: string, x: number, y: number, w: number, deg: number, bg: string, ink: string) {
  const r = w / 2;
  ctx.save();
  ctx.translate(x + r, y + r);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  text(ctx, label.toLocaleUpperCase("pt-BR"), 0, -r * 0.24, { font: `700 ${w * 0.075}px ${f}`, color: ink, align: "center", spacing: 2 });
  let px = w * 0.3;
  ctx.font = `800 ${px}px ${f}`;
  while (ctx.measureText(genre).width > r * 1.6 && px > w * 0.1) {
    px *= 0.94;
    ctx.font = `800 ${px}px ${f}`;
  }
  text(ctx, genre, 0, px * 0.52 + r * 0.08, { font: `800 ${px}px ${f}`, color: ink, align: "center", spacing: -px * 0.04 });
  ctx.restore();
}

/** Cor de cada capa já carregada (guardada por imagem). */
const tones = new WeakMap<HTMLImageElement, string | null>();
function coverColors(covers: readonly (HTMLImageElement | null)[]): string[] {
  return covers.flatMap((img) => {
    if (!img) return [];
    if (!tones.has(img)) {
      const rgb = sampleCoverRgb(img);
      tones.set(img, rgb ? rgbToHex(rgb) : null);
    }
    const tone = tones.get(img);
    return tone ? [tone] : [];
  });
}

/** O vinil é desenhado uma vez por receita e tamanho (o desenho é caro); guarda os últimos. */
const bitmaps = new Map<string, HTMLCanvasElement>();
function vinylBitmap(recipe: PressedVinylRecipe, px: number): HTMLCanvasElement {
  const key = `${px}:${JSON.stringify(recipe)}`;
  const hit = bitmaps.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const g = cv.getContext("2d");
  if (g) drawPressedVinyl(g, px / 2, px / 2, px / 2 - 1, recipe);
  bitmaps.set(key, cv);
  if (bitmaps.size > 6) bitmaps.delete(bitmaps.keys().next().value as string);
  return cv;
}
