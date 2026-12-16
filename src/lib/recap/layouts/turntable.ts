// Formato "Toca-discos": a capa do álbum nº 1 na frente, as capas 2 e 3 atrás como uma
// pilha na estante, e um vinil saindo da capa com a agulha do toca-discos pousada nele.
// No centro do disco, um selo de papel com os minutos (ou o período). Embaixo, o álbum do
// mês e as duas listas em cartões: o nº 1 grande e do 2 ao 5 menores (redesenho de 16/12/2026).

import { DICTS } from "@/i18n";
import { formatNumber, formatPlays } from "@/lib/format";
import type { RecapData, RecapListItem, RecapOptions } from "../draw";
import { contrastRatio } from "../palettes";
import { cover, eyebrow, fitFontSize, footer, hexAlpha, INNER, M, roundRect, text, W, type Ctx } from "../helpers";
import { showsItemPlays, wantsMinutes } from "../numbers";
import { wordmarkWidth } from "@/lib/canvas/brandmark";
import { shortTitle } from "../short-title";
import { ACCENT_ROOM } from "./shared";

// Medidas revistas com o dono (16/12/2026): o disco inteiro dentro da margem, menos texto
// e mais ar entre os blocos.
const SLEEVE = 560; // lado das capas
const SLEEVE_X = M;
const SLEEVE_Y = 170;
const DISC_R = 262;
const DISC_X = W - M - DISC_R; // o disco termina na margem da direita
const DISC_Y = SLEEVE_Y + SLEEVE / 2;
const LABEL_R = DISC_R * 0.34; // o selo fica todo à vista, fora da capa
const TITLE_Y = 900;
const NUMBERS_Y = 968;
const ALBUM_Y = 1066;
const LISTS_Y = 1226;
const LIST_H = 484;
const LIST_GAP = 24;
const PILLS_Y = 1762;

export function drawTurntable(ctx: Ctx, d: RecapData, o: RecapOptions) {
  const f = o.font;
  const p = o.palette;
  const c = DICTS[o.lang].canvas;

  // Capas de trás (3 e 2), pouco inclinadas, como uma pilha na estante.
  tiltedSleeve(ctx, d.covers[2] ?? null, -7, -34, -26, 2);
  tiltedSleeve(ctx, d.covers[1] ?? null, -3.5, -16, -12, 1);

  // Vinil (preto clássico ou colorido liso) com o selo de papel e a agulha.
  vinyl(ctx, DISC_X, DISC_Y, DISC_R, o.vinylColor ?? null);
  const minutes = wantsMinutes(o.numbers) && d.minutes ? d.minutes : null;
  paperLabel(
    ctx,
    f,
    DISC_X,
    DISC_Y,
    LABEL_R,
    p.accent,
    p.accentInk,
    minutes ? formatNumber(minutes, o.lang) : d.shortTag,
    minutes ? DICTS[o.lang].units.minutes : "",
    c.vinylLabel.top,
    c.vinylLabel.bottom,
  );
  tonearm(ctx, DISC_X, DISC_Y, DISC_R, isLight(p.room));

  // Capa da frente (álbum nº 1), limpa.
  shadowBox(ctx, SLEEVE_X, SLEEVE_Y, SLEEVE, SLEEVE, 12, 44, 22, 0.55);
  cover(ctx, d.covers[0] ?? null, SLEEVE_X, SLEEVE_Y, SLEEVE, SLEEVE, 12, 0);

  // Linha de cima: o @ e, se o título não disser o período ("Últimos 30 dias"), as datas.
  const size = fitFontSize(ctx, d.title, INNER, 110, 60, (px) => `800 ${px}px ${f}`);
  const who = o.showUsername === false ? c.recapAnon : `@${d.username}`;
  const top = d.dateInTitle ? who : `${who}  ·  ${d.dateText}`;
  eyebrow(ctx, f, top, M, TITLE_Y - size - ACCENT_ROOM, p.accent, INNER);
  text(ctx, d.title, M - 4, TITLE_Y, { font: `800 ${size}px ${f}`, color: p.ink, maxWidth: INNER, spacing: -size * 0.04 });
  const hasNumbers = numbersLine(ctx, d, o, minutes, M, NUMBERS_Y);

  // O álbum do mês: nome (sem "Expanded Edition" e afins) e os plays na cor de destaque.
  const album = d.albums[0];
  if (album) {
    // Sem a linha de números, o álbum sobe um pouco para não ficar um buraco embaixo do título.
    const ay = hasNumbers ? ALBUM_Y : ALBUM_Y - 44;
    eyebrow(ctx, f, d.albumHeading, M, ay, p.inkSoft, INNER);
    const name = shortTitle(album.name);
    const nameSize = fitFontSize(ctx, name, INNER, 56, 40, (px) => `800 ${px}px ${f}`);
    text(ctx, name, M, ay + 62, { font: `800 ${nameSize}px ${f}`, color: p.ink, maxWidth: INNER, spacing: -1.5 });
    subWithPlays(ctx, f, album.artist ?? null, showsItemPlays(o.numbers) ? formatPlays(album.playcount, o.lang) : null, M, ay + 108, INNER, 30, p.inkSoft, p.accent);
  }

  // As duas listas em cartões.
  const colW = (INNER - LIST_GAP) / 2;
  listCard(ctx, o, c.inYourHead, d.artists.slice(0, 5), M, LISTS_Y, colW);
  listCard(ctx, o, c.onRepeat, d.tracks.slice(0, 5), M + colW + LIST_GAP, LISTS_Y, colW);

  genrePills(ctx, d, o);
  footer(ctx, p, f);
}

/** Fundo claro? (decide a cor da agulha). */
function isLight(hex: string): boolean {
  return contrastRatio(hex, "#000000") > contrastRatio(hex, "#FFFFFF");
}

/** Sombra de um retângulo. A sombra não segue a escala do canvas: multiplica pela escala atual. */
function shadowBox(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, blur: number, offsetY: number, alpha: number) {
  const k = ctx.getTransform().a;
  ctx.save();
  ctx.shadowColor = `rgba(0,0,0,${alpha})`;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetY = offsetY * k;
  ctx.fillStyle = "#000";
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

/** Capa de trás, girada em torno do próprio centro e deslocada um pouco. */
function tiltedSleeve(ctx: Ctx, img: HTMLImageElement | null, degrees: number, dx: number, dy: number, index: number) {
  ctx.save();
  ctx.translate(SLEEVE_X + SLEEVE / 2 + dx, SLEEVE_Y + SLEEVE / 2 + dy);
  ctx.rotate((degrees * Math.PI) / 180);
  shadowBox(ctx, -SLEEVE / 2, -SLEEVE / 2, SLEEVE, SLEEVE, 12, 30, 12, 0.45);
  cover(ctx, img, -SLEEVE / 2, -SLEEVE / 2, SLEEVE, SLEEVE, 12, index);
  ctx.restore();
}

/** Disco de vinil: preto clássico (padrão) ou edição colorida lisa com poucos sulcos sutis. */
export function vinyl(ctx: Ctx, cx: number, cy: number, r: number, vinylColor: string | null) {
  ctx.save();
  ctx.fillStyle = vinylColor ?? "#0B0A09";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (vinylColor) {
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 1.5;
    for (const ratio of [0.52, 0.69, 0.85]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 48;
    for (const start of [-Math.PI * 0.34, Math.PI * 0.66]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, start, start + Math.PI * 0.2);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1.5;
    for (let rr = r * 0.42; rr < r - 8; rr += 7) {
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 60;
    for (const start of [-Math.PI * 0.35, Math.PI * 0.65]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.7, start, start + Math.PI * 0.22);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Texto em arco, letra por letra, em volta do centro (já transladado). */
function arcText(ctx: Ctx, value: string, radius: number, top: boolean, spacing: number) {
  const chars = [...value];
  const widths = chars.map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let angle = top ? -Math.PI / 2 - total / (2 * radius) : Math.PI / 2 + total / (2 * radius);
  ctx.textAlign = "center";
  chars.forEach((ch, i) => {
    const half = (widths[i] - spacing) / 2;
    const mid = top ? angle + half / radius : angle - half / radius;
    ctx.save();
    ctx.rotate(top ? mid + Math.PI / 2 : mid - Math.PI / 2);
    ctx.fillText(ch, 0, top ? -radius : radius);
    ctx.restore();
    angle = top ? angle + widths[i] / radius : angle - widths[i] / radius;
  });
  ctx.textAlign = "left";
}

/** Selo de papel: número grande no meio, texto em arco em cima e embaixo, furo do disco. */
export function paperLabel(
  ctx: Ctx,
  f: string,
  cx: number,
  cy: number,
  lr: number,
  bg: string,
  ink: string,
  big: string,
  small: string,
  topText: string,
  bottomText: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, lr, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, lr * 0.012);
  ctx.beginPath();
  ctx.arc(0, 0, lr * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = ink;
  const small_px = lr * 0.105;
  ctx.font = `700 ${small_px}px ${f}`;
  arcText(ctx, topText.toLocaleUpperCase("pt-BR"), lr * 0.76, true, small_px * 0.18);
  arcText(ctx, bottomText.toLocaleUpperCase("pt-BR"), lr * 0.84, false, small_px * 0.18);

  let bigPx = lr * 0.42;
  ctx.font = `800 ${bigPx}px ${f}`;
  while (ctx.measureText(big).width > lr * 1.35 && bigPx > 10) {
    bigPx *= 0.94;
    ctx.font = `800 ${bigPx}px ${f}`;
  }
  ctx.textAlign = "center";
  ctx.letterSpacing = `${-bigPx * 0.04}px`;
  ctx.fillText(big, 0, small ? -lr * 0.02 : bigPx * 0.35);
  ctx.letterSpacing = "0px";
  if (small) {
    ctx.font = `700 ${small_px}px ${f}`;
    ctx.letterSpacing = `${small_px * 0.18}px`;
    ctx.fillText(small.toLocaleUpperCase("pt-BR"), 0, lr * 0.3);
    ctx.letterSpacing = "0px";
  }
  ctx.textAlign = "left";
  ctx.fillStyle = "#0D0D12";
  ctx.beginPath();
  ctx.arc(0, small ? lr * 0.1 : lr * 0.5, lr * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Braço do toca-discos: base no canto de cima à direita e a agulha pousada na borda do disco. */
function tonearm(ctx: Ctx, cx: number, cy: number, r: number, lightRoom: boolean) {
  const bx = W - M - 34;
  const by = 132;
  const th = -1.15;
  const nx = cx + Math.cos(th) * r * 0.86;
  const ny = cy + Math.sin(th) * r * 0.86;
  const metal = lightRoom ? "#3A3A3A" : "#D9D9D6";
  const k = ctx.getTransform().a;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 18 * k;
  ctx.shadowOffsetY = 8 * k;
  ctx.strokeStyle = metal;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(nx + 46, ny - 56);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  ctx.translate(nx, ny);
  ctx.rotate(Math.atan2(56, -46) - Math.PI / 2);
  ctx.fillStyle = metal;
  roundRect(ctx, -18, -10, 36, 50, 6);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = lightRoom ? "#262626" : "#A3A3A0";
  ctx.beginPath();
  ctx.arc(bx, by, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.arc(bx, by, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lightRoom ? "#1A1A1A" : "#828280";
  ctx.beginPath();
  ctx.arc(bx, by, 10, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Os números ligados, numa linha embaixo do título. O principal (minutos; sem eles, os
 * scrobbles) maior e na cor de destaque; o outro menor e em cinza, para não brigarem.
 */
function numbersLine(ctx: Ctx, d: RecapData, o: RecapOptions, minutes: number | null, x: number, y: number): boolean {
  const f = o.font;
  const p = o.palette;
  const u = DICTS[o.lang].units;
  const scrobbles = showsItemPlays(o.numbers) ? formatNumber(d.total, o.lang) : null;
  const main: [string, string] | null = minutes ? [formatNumber(minutes, o.lang), u.minutes] : scrobbles ? [scrobbles, u.scrobbles] : null;
  if (!main) return false;
  const rest = minutes && scrobbles ? `${scrobbles} ${u.scrobbles}` : null;

  let cx = x;
  const draw = (value: string, font: string, color: string, spacing = 0) => {
    text(ctx, value, cx, y, { font, color, spacing });
    ctx.font = font;
    ctx.letterSpacing = `${spacing}px`;
    cx += ctx.measureText(value).width;
    ctx.letterSpacing = "0px";
  };
  draw(main[0], `800 44px ${f}`, p.accent, -1);
  draw(` ${main[1]}`, `700 30px ${f}`, p.accent);
  if (rest) draw(`   ·   ${rest}`, `500 28px ${f}`, p.inkSoft);
  return true;
}

/** "Artista · 79 reproduções": o artista em cinza e as reproduções em negrito na cor de destaque. */
export function subWithPlays(
  ctx: Ctx,
  f: string,
  artist: string | null,
  plays: string | null,
  x: number,
  y: number,
  width: number,
  px: number,
  soft: string,
  accent: string,
) {
  if (!artist && !plays) return;
  if (!plays) {
    text(ctx, artist ?? "", x, y, { font: `500 ${px}px ${f}`, color: soft, maxWidth: width });
    return;
  }
  ctx.font = `800 ${px}px ${f}`;
  const playsW = ctx.measureText(plays).width;
  if (!artist) {
    text(ctx, plays, x, y, { font: `800 ${px}px ${f}`, color: accent });
    return;
  }
  const head = `${artist}  ·  `;
  ctx.font = `500 ${px}px ${f}`;
  const headW = Math.min(ctx.measureText(head).width, width - playsW);
  text(ctx, head, x, y, { font: `500 ${px}px ${f}`, color: soft, maxWidth: width - playsW });
  text(ctx, plays, x + headW, y, { font: `800 ${px}px ${f}`, color: accent });
}

/**
 * Cartão de lista: o nº 1 grande (com as reproduções, se ligadas), uma linha fina e do 2 ao 5
 * menores, sem números (pedido do dono: os números em todas as linhas deixavam o card cheio).
 */
function listCard(ctx: Ctx, o: RecapOptions, title: string, items: RecapListItem[], x: number, y: number, w: number) {
  const f = o.font;
  const p = o.palette;
  ctx.fillStyle = p.card;
  roundRect(ctx, x, y, w, LIST_H, 24);
  ctx.fill();

  const px = x + 36;
  const inner = w - 72;
  eyebrow(ctx, f, title, px, y + 62, p.accent, inner);

  const [first, ...rest] = items;
  if (!first) return;
  const plays = showsItemPlays(o.numbers) ? formatPlays(first.playcount, o.lang) : null;
  const firstName = shortTitle(first.name);
  const firstPx = fitFontSize(ctx, firstName, inner, 38, 30, (n) => `800 ${n}px ${f}`);
  // Sem linha embaixo (artista sem as reproduções), o nº 1 desce para o meio do espaço até a linha fina.
  const firstY = first.artist || plays ? y + 124 : y + 142;
  text(ctx, firstName, px, firstY, { font: `800 ${firstPx}px ${f}`, color: p.ink, maxWidth: inner, spacing: -1 });
  subWithPlays(ctx, f, first.artist ?? null, plays, px, y + 162, inner, 25, p.inkSoft, p.accent);

  ctx.fillStyle = hexAlpha(p.ink, 0.12);
  ctx.fillRect(px, y + 194, inner, 2);

  rest.forEach((item, i) => {
    const base = y + 244 + i * 62;
    text(ctx, shortTitle(item.name), px, base, { font: `700 ${item.artist ? 26 : 29}px ${f}`, color: hexAlpha(p.ink, 0.9), maxWidth: inner });
    if (item.artist) text(ctx, item.artist, px, base + 26, { font: `500 21px ${f}`, color: p.inkSoft, maxWidth: inner });
  });
}

/** Gêneros em pílulas de contorno, só os que cabem antes do logo. */
function genrePills(ctx: Ctx, d: RecapData, o: RecapOptions) {
  if (!d.genres || d.genres.length === 0) return;
  const f = o.font;
  const p = o.palette;
  const limit = M + INNER - wordmarkWidth(ctx, 42) - 32;
  let gx = M;
  ctx.font = `600 28px ${f}`;
  for (const genre of d.genres.slice(0, 5)) {
    ctx.font = `600 28px ${f}`;
    const w = ctx.measureText(genre).width + 44;
    if (gx + w > limit) break;
    ctx.strokeStyle = hexAlpha(p.ink, 0.35);
    ctx.lineWidth = 2;
    roundRect(ctx, gx, PILLS_Y, w, 52, 26);
    ctx.stroke();
    text(ctx, genre, gx + 22, PILLS_Y + 35, { font: `600 28px ${f}`, color: p.ink });
    gx += w + 12;
  }
}
