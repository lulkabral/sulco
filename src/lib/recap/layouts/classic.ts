// Formato "Clássico": o encarte. Faixa de 5 capas inteiras de ponta a ponta no topo,
// título, a linha "seu mês em números" (com os números ligados), cartão do álbum em
// destaque e quatro cartões com as listas. Só DM Sans (redesenho de 16/12/2026).

import { DICTS } from "@/i18n";
import { formatNumber, formatPlays } from "@/lib/format";
import { genreCardColor } from "@/lib/tops-card/genre-colors";
import { albumShareOfArtist } from "../album-share";
import type { RecapData, RecapListItem, RecapOptions } from "../draw";
import { card, cover, eyebrow, fitFontSize, footer, INNER, M, roundRect, text, W, type Ctx } from "../helpers";
import { showsItemPlays, wantsMinutes } from "../numbers";

const STRIP = W / 5; // lado de cada capa da faixa (216)
const GAP = 24;
const COL_W = (INNER - GAP) / 2;
const LISTS_Y = [970, 1396];
const LIST_H = 410;
const ROW = 64;
/** Letra da linha de apoio nos cartões (artista embaixo do nome); 23 é o que cabe nas linhas de 64 px. */
const SUB_PX = 23;

export function drawClassic(ctx: Ctx, d: RecapData, o: RecapOptions) {
  const f = o.font;
  const p = o.palette;
  const t = DICTS[o.lang];

  // Faixa de capas inteiras, retas, de ponta a ponta, com um fio na cor de destaque.
  for (let i = 0; i < 5; i++) cover(ctx, d.covers[i] ?? null, i * STRIP, 0, STRIP, STRIP, 0, i);
  ctx.fillStyle = p.accent;
  ctx.fillRect(0, STRIP, W, 6);

  // Cabeçalho: "Recap · @usuário" à esquerda, datas à direita, título embaixo.
  eyebrow(ctx, f, o.showUsername === false ? t.canvas.recapAnon : t.canvas.recapOf(d.username), M, 300, p.accent, INNER * 0.5);
  eyebrow(ctx, f, d.dateText, M + INNER, 300, p.inkSoft, INNER * 0.46, "right");
  const size = fitFontSize(ctx, d.title, INNER, 108, 60, (px) => `800 ${px}px ${f}`);
  text(ctx, d.title, M - 4, 412, { font: `800 ${size}px ${f}`, color: p.ink, maxWidth: INNER, spacing: -size * 0.04 });

  // Seu mês em números (só com os números ligados), solto, sem linhas em volta.
  const stats = statsFor(d, o);
  if (stats.length) {
    // Colunas de no máximo 1/4 da largura: com poucos números, eles não ficam espalhados.
    const sw = INNER / Math.max(stats.length, 4);
    stats.forEach(([value, label, accent], i) => {
      const x = M + i * sw;
      const px = fitFontSize(ctx, value, sw - 12, 54, 34, (n) => `800 ${n}px ${f}`);
      text(ctx, value, x, 538, { font: `800 ${px}px ${f}`, color: accent ? p.accent : p.ink, spacing: -1.5 });
      smallCaps(ctx, f, label, x, 576, 20, p.inkSoft, sw - 12);
    });
  }

  // Cartão do álbum em destaque (mais alto quando não há a linha de números).
  const top = stats.length ? 640 : 530;
  const h = 940 - top;
  card(ctx, p, M, top, INNER, h, 32);
  const side = h - 60;
  cover(ctx, d.covers[0] ?? null, M + 30, top + 30, side, side, 16, 0);
  const album = d.albums[0];
  if (album) {
    const x = M + 30 + side + 40;
    const w = M + INNER - 36 - x;
    const mid = top + h / 2;
    smallCaps(ctx, f, d.albumHeading, x, mid - 74, 22, p.accent, w);
    const nameSize = fitFontSize(ctx, album.name, w, 48, 32, (n) => `800 ${n}px ${f}`);
    text(ctx, album.name, x, mid - 14, { font: `800 ${nameSize}px ${f}`, color: p.ink, maxWidth: w, spacing: -1 });
    if (album.artist) text(ctx, album.artist, x, mid + 32, { font: `500 30px ${f}`, color: p.inkSoft, maxWidth: w });
    if (showsItemPlays(o.numbers)) {
      const share = albumShareOfArtist(album, d.artists);
      if (share && album.artist) {
        // Barra: quanto do que ouviu do artista foi este disco.
        ctx.fillStyle = p.line;
        roundRect(ctx, x, mid + 72, w, 10, 5);
        ctx.fill();
        ctx.fillStyle = p.accent;
        roundRect(ctx, x, mid + 72, Math.max(10, w * share.fraction), 10, 5);
        ctx.fill();
        const right = t.tops.shareOfArtist(share.pct, album.artist);
        ctx.font = `700 20px ${f}`;
        ctx.letterSpacing = "3.2px";
        const rightW = Math.min(ctx.measureText(right.toLocaleUpperCase("pt-BR")).width, w * 0.6);
        ctx.letterSpacing = "0px";
        smallCaps(ctx, f, formatPlays(album.playcount, o.lang), x, mid + 118, 20, p.inkSoft, w - rightW - 16);
        smallCaps(ctx, f, right, x + w, mid + 118, 20, p.inkSoft, w * 0.6, "right");
      } else {
        text(ctx, formatPlays(album.playcount, o.lang), x, mid + 84, { font: `800 26px ${f}`, color: p.accent, maxWidth: w });
      }
    }
  }

  // Quatro cartões: artistas, músicas, álbuns e gêneros.
  listCard(ctx, o, M, LISTS_Y[0], t.lists.artists, d.artists.slice(0, 5));
  listCard(ctx, o, M + COL_W + GAP, LISTS_Y[0], t.lists.tracks, d.tracks.slice(0, 5));
  listCard(ctx, o, M, LISTS_Y[1], t.lists.albums, d.albums.slice(0, 5));
  genresCard(ctx, o, M + COL_W + GAP, LISTS_Y[1], d.genres);

  footer(ctx, p, f);
}

/** Números da linha "seu mês": [valor, rótulo, na cor de destaque?]. Vazio com os números desligados. */
function statsFor(d: RecapData, o: RecapOptions): [string, string, boolean][] {
  if (o.numbers === "none") return [];
  const t = DICTS[o.lang];
  const out: [string, string, boolean][] = [];
  if (wantsMinutes(o.numbers) && d.minutes) out.push([formatNumber(d.minutes, o.lang), t.units.minutes, true]);
  if (showsItemPlays(o.numbers)) out.push([formatNumber(d.total, o.lang), t.units.scrobbles, out.length === 0]);
  if (d.counts) {
    out.push([formatNumber(d.counts.artists, o.lang), t.lists.artists, false]);
    out.push([formatNumber(d.counts.albums, o.lang), t.lists.albums, false]);
    out.push([formatNumber(d.counts.tracks, o.lang), t.lists.tracks, false]);
  }
  return out.slice(0, 5);
}

/** Rótulo pequeno em caixa alta e espaçado, em DM Sans (tamanho livre, ao contrário do `eyebrow`). */
function smallCaps(ctx: Ctx, f: string, value: string, x: number, y: number, px: number, color: string, maxWidth: number, align: CanvasTextAlign = "left") {
  text(ctx, value.toLocaleUpperCase("pt-BR"), x, y, { font: `700 ${px}px ${f}`, color, maxWidth, align, spacing: px * 0.16 });
}

function listCard(ctx: Ctx, o: RecapOptions, x: number, top: number, title: string, items: RecapListItem[]) {
  const f = o.font;
  const p = o.palette;
  card(ctx, p, x, top, COL_W, LIST_H, 28);
  const pad = 30;
  const inner = COL_W - pad * 2;
  const left = x + pad;
  const rankW = 46;
  smallCaps(ctx, f, title, left, top + 54, 22, p.inkSoft, inner);
  const plays = showsItemPlays(o.numbers);

  items.forEach((item, i) => {
    const base = top + 110 + i * ROW;
    if (i) {
      ctx.fillStyle = p.line;
      ctx.fillRect(left + rankW, base - 30, inner - rankW, 1.5);
    }
    text(ctx, String(i + 1), left, base, { font: `800 28px ${f}`, color: p.accent });
    let nameW = inner - rankW;
    if (plays) {
      const n = formatNumber(item.playcount, o.lang);
      ctx.font = `600 22px ${f}`;
      nameW -= ctx.measureText(n).width + 12;
      text(ctx, n, left + inner, base, { font: `600 22px ${f}`, color: p.inkFaint, align: "right" });
    }
    text(ctx, item.name, left + rankW, base, { font: `${i ? 700 : 800} ${item.artist ? 26 : 28}px ${f}`, color: p.ink, maxWidth: nameW });
    if (item.artist) text(ctx, item.artist, left + rankW, base + 25, { font: `500 ${SUB_PX}px ${f}`, color: p.inkSoft, maxWidth: inner - rankW });
  });
}

function genresCard(ctx: Ctx, o: RecapOptions, x: number, top: number, genres: string[] | null | undefined) {
  const f = o.font;
  const p = o.palette;
  card(ctx, p, x, top, COL_W, LIST_H, 28);
  const pad = 30;
  const inner = COL_W - pad * 2;
  const left = x + pad;
  const c = DICTS[o.lang].canvas;
  smallCaps(ctx, f, DICTS[o.lang].lists.genres, left, top + 54, 22, p.inkSoft, inner);
  if (!genres || genres.length === 0) {
    const note = genres === undefined ? c.calculating : genres ? c.noTags : c.unavailable;
    text(ctx, note, left, top + 110, { font: `500 26px ${f}`, color: p.inkSoft });
    return;
  }
  genres.slice(0, 5).forEach((genre, i) => {
    const base = top + 110 + i * ROW;
    // Cor de cada gênero (as mesmas da Visão geral), puxada para o texto até ler bem no cartão.
    const color = genreCardColor(i, p.card, p.ink);
    text(ctx, String(i + 1), left, base, { font: `800 28px ${f}`, color: p.accent });
    text(ctx, genre, left + 46, base, { font: `${i ? 700 : 800} 28px ${f}`, color, maxWidth: inner - 46 });
    ctx.fillStyle = p.line;
    roundRect(ctx, left + 46, base + 12, inner - 46, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, left + 46, base + 12, (inner - 46) * (1 - i * 0.17), 7, 3.5);
    ctx.fill();
  });
}
