// Pôsteres da contracapa do Beatback 2026 (PLANO-BEATBACK.md, seção 10), desenhados em canvas
// 1080 × 1920 com o mesmo layout do pôster ao vivo (protótipo v20: posterA e posterC).
// As medidas do protótipo estão em cqw do cartão (100 de largura, 177,8 de altura): aqui, 1 = 10,8 px.
// Privacidade: a entrada não tem username. O pôster usa só o número de prensagem.

import { SEAL_ICONS } from "./seal-icons";
import { sealArcStyle, sealNameSize, type SealLabelText, type SealStyle } from "./seals";
import { BB } from "./story-themes";

export const POSTER_W = 1080;
export const POSTER_H = 1920;
/** O pôster baixado sai ampliado (2160 × 3840), como os cards de Tops: nítido com zoom e em telas grandes. */
export const POSTER_EXPORT_SCALE = 2;
const U = POSTER_W / 100;

export type PosterKind = "press" | "seal";

export type PosterTheme = { id: string; bg: string; ink: string; acc: string; dot: string };

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;

/** As 9 cores do pôster (PTHEMES): só pares da paleta do sulco, todos com contraste bom. */
export const POSTER_THEMES: readonly PosterTheme[] = [
  { id: "preto", bg: preto, ink: creme, acc: ambar, dot: ambar },
  { id: "rosa", bg: rosa, ink: preto, acc: preto, dot: creme },
  { id: "cobalto", bg: cobalto, ink: creme, acc: ambar, dot: ambar },
  { id: "ambar", bg: ambar, ink: preto, acc: preto, dot: tomate },
  { id: "tomate", bg: tomate, ink: preto, acc: preto, dot: creme },
  { id: "turquesa", bg: turquesa, ink: preto, acc: preto, dot: rosa },
  { id: "lilas", bg: lilas, ink: preto, acc: preto, dot: rosa },
  { id: "creme", bg: creme, ink: preto, acc: tomate, dot: tomate },
  { id: "noite", bg: preto, ink: creme, acc: turquesa, dot: rosa },
];

/** Cor inicial de cada pôster: Prensagem em preto; Selo na cor do rótulo do selo da pessoa. */
export function initialPosterTheme(kind: PosterKind, sealLabelColor: string): number {
  if (kind === "press") return 0;
  const i = POSTER_THEMES.findIndex((t) => t.bg.toUpperCase() === sealLabelColor.toUpperCase());
  return i < 0 ? 1 : i;
}

/** Logo do rodapé: disco na cor de destaque (Prensagem) ou da tinta (Selo), "s" na cor do fundo. */
export const posterLogo = (kind: PosterKind, t: PosterTheme) => ({ disc: kind === "press" ? t.acc : t.ink, ink: t.bg });

export type PosterTexts = {
  kicker: string;
  pressing: string;
  albumOfYear: string;
  genreSticker: string;
  artists: string;
  tracks: string;
  data: string;
  site: string;
  number: string;
};

export type PosterCover = { image: CanvasImageSource | null; bg: string; accent: string; mark: string; ink: string };

export type PosterInput = {
  kind: PosterKind;
  theme: PosterTheme;
  texts: PosterTexts;
  album: string;
  cover: PosterCover;
  genre: string | null;
  artists: string[];
  tracks: string[];
  seal: { style: SealStyle; text: SealLabelText; icon: CanvasImageSource | null };
  /** O vinil prensado (bitmap quadrado, sem rótulo). */
  vinyl: CanvasImageSource;
  fonts: { sans: string; mono: string };
};

type C = CanvasRenderingContext2D;

/** Texto com caixa alta e espaçamento (DM Mono 500), como os rótulos do pôster. */
function mono(ctx: C, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign, font: string) {
  ctx.font = `500 ${size * U}px ${font}`;
  ctx.letterSpacing = `${size * U * 0.14}px`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s.toUpperCase(), x * U, y * U);
  ctx.letterSpacing = "0px";
}

/** Corta o texto com reticências até caber na largura (px). */
function fit(ctx: C, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  let out = s;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** "beatback." com o ponto na cor `dotColor`. Topo em `top` (unidades), tamanho em `size`. */
function logo(ctx: C, x: number, top: number, size: number, ink: string, dotColor: string, font: string) {
  ctx.font = `800 ${size * U}px ${font}`;
  ctx.letterSpacing = `${-size * U * 0.07}px`;
  ctx.textAlign = "left";
  const base = (top + size * 0.78) * U;
  ctx.fillStyle = ink;
  ctx.fillText("beatback", x * U, base);
  const w = ctx.measureText("beatback").width;
  ctx.fillStyle = dotColor;
  ctx.fillText(".", x * U + w, base);
  ctx.letterSpacing = "0px";
}

/** Capa (imagem ou desenhada), girada no centro. */
function cover(ctx: C, c: PosterCover, x: number, y: number, w: number, deg: number, font: string) {
  const s = w * U;
  ctx.save();
  ctx.translate(x * U + s / 2, y * U + s / 2);
  ctx.rotate((deg * Math.PI) / 180);
  // A sombra não acompanha a escala do canvas (exportação em 2x): multiplica pela escala atual.
  const m = typeof ctx.getTransform === "function" ? ctx.getTransform() : null;
  const k = m ? Math.hypot(m.a, m.b) || 1 : 1;
  ctx.shadowColor = "rgba(0,0,0,.48)";
  ctx.shadowBlur = 5.5 * U * k;
  ctx.shadowOffsetX = 1.2 * U * k;
  ctx.shadowOffsetY = 2.2 * U * k;
  ctx.fillStyle = c.bg;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.shadowColor = "transparent";
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.rect(-s / 2, -s / 2, s, s);
  ctx.clip();
  if (c.image) {
    ctx.drawImage(c.image, -s / 2, -s / 2, s, s);
  } else {
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(-s / 2 + s * 0.84, -s / 2 + s * 0.22, s * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.ink;
    ctx.font = `800 ${s * 0.29}px ${font}`;
    ctx.letterSpacing = `${-s * 0.29 * 0.05}px`;
    ctx.textAlign = "left";
    ctx.fillText(c.mark, -s / 2 + s * 0.08, s / 2 - s * 0.06);
    ctx.letterSpacing = "0px";
  }
  ctx.restore();
}

export type GenreStickerLayout = {
  lines: string[];
  /** Tamanho da fonte do gênero em unidades do pôster (cqw / U). */
  fontSize: number;
  /** Tamanho fixo do rótulo "MEU GÊNERO" em unidades do pôster. */
  labelSize: number;
};

/** Divide e dimensiona o nome do gênero para caber inteiro no adesivo redondo, sem reticências. */
export function genreStickerLayout(genre: string, diameter: number): GenreStickerLayout {
  const clean = genre.trim();
  const labelSize = Number((diameter * 0.082).toFixed(2));

  let lines: string[] = [clean];
  if (clean.length > 9) {
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      let best = 1;
      let bestDiff = Infinity;
      for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(" ").length;
        const b = words.slice(i).join(" ").length;
        const diff = Math.abs(a - b);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = i;
        }
      }
      lines = [words.slice(0, best).join(" "), words.slice(best).join(" ")];
    } else if (clean.includes("-")) {
      const idx = clean.indexOf("-");
      if (idx > 1 && idx < clean.length - 2) {
        lines = [clean.slice(0, idx + 1), clean.slice(idx + 1)];
      }
    }
  }

  const longest = Math.max(1, ...lines.map((l) => [...l].length));
  const inner = diameter * (lines.length > 1 ? 0.74 : 0.82);
  const maxFs = diameter * (lines.length > 1 ? 0.21 : 0.32);
  const minFs = diameter * 0.115;
  const byWidth = inner / (longest * 0.56);
  const fontSize = Number(Math.max(minFs, Math.min(maxFs, byWidth)).toFixed(2));
  return { lines, fontSize, labelSize };
}

/** Adesivo redondo "meu gênero / rock" com tamanho adaptável para nunca recortar. */
function sticker(ctx: C, label: string, genre: string, x: number, y: number, w: number, deg: number, bg: string, ink: string, f: PosterInput["fonts"]) {
  const r = (w * U) / 2;
  const layout = genreStickerLayout(genre, w);
  ctx.save();
  ctx.translate(x * U + r, y * U + r);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";

  const labelPx = layout.labelSize * U;
  ctx.font = `500 ${labelPx}px ${f.mono}`;
  ctx.letterSpacing = `${labelPx * 0.1}px`;
  const labelY = layout.lines.length > 1 ? -r * 0.34 : -r * 0.24;
  ctx.fillText(label.toUpperCase(), 0, labelY);

  let fsPx = layout.fontSize * U;
  const maxWidth = r * (layout.lines.length > 1 ? 1.56 : 1.72);
  const minPx = w * 0.1 * U;
  while (fsPx > minPx) {
    ctx.font = `800 ${fsPx}px ${f.sans}`;
    ctx.letterSpacing = `${-fsPx * 0.04}px`;
    const widest = Math.max(...layout.lines.map((line) => ctx.measureText(line).width));
    if (widest <= maxWidth) break;
    fsPx *= 0.94;
  }

  if (layout.lines.length === 1) {
    ctx.fillText(layout.lines[0], 0, fsPx * 0.52 + r * 0.08);
  } else {
    const lh = fsPx * 1.04;
    ctx.fillText(layout.lines[0], 0, r * 0.06);
    ctx.fillText(layout.lines[1], 0, r * 0.06 + lh);
  }
  ctx.letterSpacing = "0px";
  ctx.restore();
}

/** Texto em arco em volta de (0,0), centrado no topo (`top`) ou embaixo. */
function arcText(ctx: C, s: string, r: number, top: boolean, letter: number) {
  const chars = [...s];
  const widths = chars.map((ch) => ctx.measureText(ch).width + letter);
  const total = widths.reduce((a, b) => a + b, 0) - letter;
  let theta = top ? -Math.PI / 2 - total / (2 * r) : Math.PI / 2 + total / (2 * r);
  ctx.textAlign = "center";
  chars.forEach((ch, i) => {
    const half = widths[i] - letter;
    const mid = top ? theta + half / 2 / r : theta - half / 2 / r;
    ctx.save();
    ctx.rotate(top ? mid + Math.PI / 2 : mid - Math.PI / 2);
    ctx.fillText(ch, 0, top ? -r : r);
    ctx.restore();
    theta = top ? theta + widths[i] / r : theta - widths[i] / r;
  });
}

/**
 * O rótulo do selo (o mesmo desenho de sealLabelSvg), direto no canvas, com as fontes da página.
 * `d` é o diâmetro em px; o desenho original mede 138 (de -69 a 69).
 */
export function drawSealLabel(ctx: C, cx: number, cy: number, d: number, seal: PosterInput["seal"], f: PosterInput["fonts"]) {
  const k = d / 138;
  const { style, text, icon } = seal;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.fillStyle = style.l;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = style.k;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, 63.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = style.k;
  const top = sealArcStyle(text.catalog, 7.4, 54);
  const bottom = sealArcStyle(text.data, 7.8, 60);
  ctx.font = `500 ${top.size}px ${f.mono}`;
  arcText(ctx, text.catalog.toUpperCase(), 54, true, top.spacing);
  ctx.font = `500 ${bottom.size}px ${f.mono}`;
  arcText(ctx, text.data.toUpperCase(), 60, false, bottom.spacing);
  if (icon) ctx.drawImage(icon, -22.4, -21 - 22.4, 44.8, 44.8);
  ctx.fillStyle = BB.preto;
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = style.k;
  ctx.textAlign = "center";
  ctx.font = `800 ${sealNameSize(text.name)}px ${f.sans}`;
  ctx.letterSpacing = "-0.9px";
  ctx.fillText(text.name, 0, 26);
  ctx.letterSpacing = "0px";
  ctx.restore();
}

/** O ícone do selo como SVG avulso (para virar imagem e ir para o canvas). */
export function sealIconSvg(style: SealStyle): string {
  const body = SEAL_ICONS[style.icon](style.ik ?? style.k, style.ia ?? style.a, "ic");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -40 80 80" width="512" height="512">${body}</svg>`;
}

/** Vinil com o selo no rótulo (33,5% do diâmetro). */
function vinylWithSeal(ctx: C, input: PosterInput, x: number, y: number, w: number) {
  const s = w * U;
  ctx.drawImage(input.vinyl, x * U, y * U, s, s);
  drawSealLabel(ctx, x * U + s / 2, y * U + s / 2, s * 0.335, input.seal, input.fonts);
}

/** As duas listas: meus artistas e minhas músicas (top 5). */
function lists(ctx: C, input: PosterInput, top: number) {
  const { theme: t, texts, fonts } = input;
  const colW = (86 - 6) / 2;
  [
    [texts.artists, input.artists],
    [texts.tracks, input.tracks],
  ].forEach(([title, items], col) => {
    const x = 7 + col * (colW + 6);
    mono(ctx, title as string, x, top + 2.3, 2.3, t.acc, "left", fonts.mono);
    (items as string[]).slice(0, 5).forEach((name, i) => {
      const y = top + 2.3 * 1.2 + 1.8 + 1.5 + 4.4 * 0.95 + i * (4.4 * 1.12 + 1.5);
      ctx.globalAlpha = 0.5;
      ctx.font = `500 ${2.4 * U}px ${fonts.mono}`;
      ctx.fillStyle = t.ink;
      ctx.textAlign = "left";
      ctx.fillText(String(i + 1), x * U, (y - 0.6) * U);
      const nw = ctx.measureText(String(i + 1)).width + 1.8 * U;
      ctx.globalAlpha = 1;
      ctx.font = `800 ${4.4 * U}px ${fonts.sans}`;
      ctx.letterSpacing = `${-4.4 * U * 0.035}px`;
      ctx.fillText(fit(ctx, name, colW * U - nw), x * U + nw, y * U);
      ctx.letterSpacing = "0px";
    });
  });
}

/** Rodapé: "dados: Last.fm" e "sulcofm.com.br" + o logo. */
function footer(ctx: C, input: PosterInput) {
  const { theme: t, texts, fonts, kind } = input;
  const y = (177.8 - 5 - 1.2) * U;
  ctx.font = `500 ${2.3 * U}px ${fonts.sans}`;
  ctx.fillStyle = t.ink;
  ctx.globalAlpha = 0.65;
  ctx.textAlign = "left";
  ctx.fillText(texts.data, 7 * U, y);
  ctx.globalAlpha = 0.9;
  ctx.font = `800 ${3.4 * U}px ${fonts.sans}`;
  ctx.letterSpacing = `${-3.4 * U * 0.05}px`;
  const ulco = ctx.measureText("ulco").width;
  const lx = 93 * U - ulco;
  ctx.fillText("ulco", lx, y + 0.2 * U);
  ctx.letterSpacing = "0px";
  const lg = posterLogo(kind, t);
  const r = 2 * U;
  ctx.fillStyle = lg.disc;
  ctx.beginPath();
  ctx.arc(lx - r, y - 1.1 * U, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lg.ink;
  ctx.textAlign = "center";
  ctx.font = `800 ${2.6 * U}px ${fonts.sans}`;
  ctx.fillText("s", lx - r, y - 0.25 * U);
  ctx.font = `500 ${2.3 * U}px ${fonts.sans}`;
  ctx.fillStyle = t.ink;
  ctx.textAlign = "right";
  ctx.fillText(texts.site, lx - 2 * r - 2.2 * U, y);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}

/** Legenda "meu álbum do ano · Americana" (e o nº à direita, no Selo). */
function caption(ctx: C, input: PosterInput, top: number, labelColor: string, withNumber: boolean) {
  const { theme: t, texts, fonts } = input;
  const base = top + 3.2;
  mono(ctx, `${texts.albumOfYear} · `, 7, base, 2.3, labelColor, "left", fonts.mono);
  ctx.font = `500 ${2.3 * U}px ${fonts.mono}`;
  ctx.letterSpacing = `${2.3 * U * 0.14}px`;
  const lw = ctx.measureText(`${texts.albumOfYear} · `.toUpperCase()).width;
  ctx.letterSpacing = `${-4 * U * 0.03}px`;
  ctx.font = `800 ${4 * U}px ${fonts.sans}`;
  ctx.fillStyle = t.ink;
  ctx.textAlign = "left";
  const room = (withNumber ? 70 : 86) * U - lw;
  ctx.fillText(fit(ctx, input.album, room), 7 * U + lw, base * U);
  ctx.letterSpacing = "0px";
  if (withNumber) mono(ctx, texts.number, 93, base, 2.3, labelColor, "right", fonts.mono);
}

/** Desenha o pôster inteiro em 1080 × 1920. */
export function drawPoster(ctx: C, input: PosterInput) {
  const { kind, theme: t, texts, fonts } = input;
  ctx.save();
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  ctx.textBaseline = "alphabetic";

  if (kind === "press") {
    mono(ctx, texts.kicker, 7, 6 + 2.3, 2.3, t.acc, "left", fonts.mono);
    mono(ctx, texts.pressing, 93, 6 + 2.3, 2.3, t.acc, "right", fonts.mono);
    logo(ctx, 6, 12, 21, t.ink, t.acc, fonts.sans);
    // estroboscópio em volta do vinil
    (
      [
        [31.4, 84, 0.42, t.acc, 1],
        [33.8, 92, 0.42, t.ink, 0.55],
      ] as const
    ).forEach(([r, n, w, c, a]) => {
      ctx.fillStyle = c;
      ctx.globalAlpha = a;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc((64.5 + r * Math.cos(ang)) * U, (67.5 + r * Math.sin(ang)) * U, w * U, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
    vinylWithSeal(ctx, input, 35.5, 38.5, 58);
    cover(ctx, input.cover, 5.5, 43, 48, -3, fonts.sans);
    if (input.genre) sticker(ctx, texts.genreSticker, input.genre, 2, 36.5, 18, -12, t.acc, t.bg, fonts);
    caption(ctx, input, 106, t.acc, false);
    lists(ctx, input, 119);
  } else {
    // Centro do disco no meio do pôster: (100 − 114) / 2 = −7.
    vinylWithSeal(ctx, input, -7, -26, 114);
    cover(ctx, input.cover, 7, 57, 33, -6, fonts.sans);
    if (input.genre) sticker(ctx, texts.genreSticker, input.genre, 30.5, 80.5, 16.5, 10, t.ink, t.bg, fonts);
    caption(ctx, input, 98, t.ink, true);
    logo(ctx, 6, 105, 20.5, t.ink, t.dot, fonts.sans);
    lists(ctx, input, 128);
  }
  footer(ctx, input);
  ctx.restore();
}
