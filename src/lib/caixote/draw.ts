// Desenho da imagem do Caixote no canvas. As posições vêm de layout.ts; as cores, de theme.ts.
// Roda só no navegador (a imagem é gerada no aparelho da pessoa).

import { truncateText, wrapText } from "@/lib/canvas/text";
import { SITE_HOST } from "@/lib/site";
import type { CaixoteCell, CaixoteLayout } from "./layout";
import { averageLuminance, type CaixoteBackground, type CaixoteTheme } from "./theme";

export type CaixoteDisc = { album: string; artist: string };

export type CaixoteScene = {
  layout: CaixoteLayout;
  title: string;
  /** Um por espaço do arranjo; null = espaço vazio. */
  discs: readonly (CaixoteDisc | null)[];
  /** Capa de cada espaço: imagem pronta, null (sem capa) ou undefined (ainda carregando). */
  covers: readonly (HTMLImageElement | null | undefined)[];
  theme: CaixoteTheme;
  background: CaixoteBackground;
  /** A imagem de fundo da pessoa, quando `background.kind === "image"`. */
  backgroundImage?: HTMLImageElement | null;
  fonts: { sans: string; mono: string };
};

/** Marcas só da tela (nunca no arquivo): espaço escolhido, espaço sob o mouse e o "+" nos vazios. */
export type CaixoteUi = { selected?: number; hover?: number; emptyMarks?: boolean };

type Ctx = CanvasRenderingContext2D;

/** Ajusta o tamanho do canvas, aplica a escala e desenha. */
export function renderCaixote(canvas: HTMLCanvasElement, scene: CaixoteScene, scale: number, ui?: CaixoteUi): void {
  const { width, height } = scene.layout;
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawCaixote(ctx, scene, ui);
}

export function drawCaixote(ctx: Ctx, scene: CaixoteScene, ui: CaixoteUi = {}): void {
  const { layout: l, theme: t, fonts } = scene;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = t.background;
  ctx.fillRect(0, 0, l.width, l.height);
  if (scene.background.kind === "image" && scene.backgroundImage) {
    drawBackgroundImage(ctx, scene.backgroundImage, l.width, l.height, scene.background.blur);
    if (scene.background.dim > 0) {
      ctx.fillStyle = `rgba(0,0,0,${scene.background.dim})`;
      ctx.fillRect(0, 0, l.width, l.height);
    }
  }

  const title = scene.title.trim();
  if (l.title && title) {
    ctx.font = `800 ${l.title.size}px ${fonts.sans}`;
    ctx.letterSpacing = `${-l.title.size * 0.035}px`;
    ctx.fillStyle = t.ink;
    ctx.fillText(truncateText(title, l.title.maxWidth, (s) => ctx.measureText(s).width), l.title.x, l.title.baseline);
    ctx.letterSpacing = "0px";
  }

  for (const cell of l.cells) {
    const disc = scene.discs[cell.index] ?? null;
    drawCell(ctx, cell, disc, scene.covers[cell.index], scene, ui);
  }

  if (l.legend) drawLegend(ctx, scene);
  drawFooter(ctx, scene);
}

/** Cantos arredondados para pixel inteiro: capas lado a lado sem fresta nem sobreposição. */
function snap(cell: CaixoteCell) {
  const x0 = Math.round(cell.x);
  const y0 = Math.round(cell.y);
  return { x: x0, y: y0, w: Math.round(cell.x + cell.size) - x0, h: Math.round(cell.y + cell.size) - y0 };
}

function drawCell(
  ctx: Ctx,
  cell: CaixoteCell,
  disc: CaixoteDisc | null,
  cover: HTMLImageElement | null | undefined,
  scene: CaixoteScene,
  ui: CaixoteUi,
): void {
  const { theme: t } = scene;
  const r = snap(cell);

  if (disc && cover) {
    const side = Math.min(cover.naturalWidth, cover.naturalHeight);
    const sx = (cover.naturalWidth - side) / 2;
    const sy = (cover.naturalHeight - side) / 2;
    ctx.drawImage(cover, sx, sy, side, side, r.x, r.y, r.w, r.h);
  } else {
    ctx.fillStyle = t.empty;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (disc && cover === null) drawNoCover(ctx, r, disc, scene);
    if (!disc && ui.emptyMarks) drawPlus(ctx, r, t.soft);
  }

  if (cell.index === ui.selected || cell.index === ui.hover) {
    const line = Math.max(3, Math.min(6, r.w / 24));
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = line;
    ctx.strokeRect(r.x + line / 2, r.y + line / 2, r.w - line, r.h - line);
  }
}

/**
 * Disco sem capa (nem no Last.fm nem na Deezer, e a pessoa não enviou uma): o nome do disco
 * em negrito no meio do quadrado e o artista embaixo, mais claro, como uma capa só de texto.
 */
function drawNoCover(ctx: Ctx, r: { x: number; y: number; w: number; h: number }, disc: CaixoteDisc, scene: CaixoteScene) {
  const side = r.w;
  if (side < 36) return;
  const pad = side * 0.1;
  const maxWidth = side - pad * 2;
  const size = Math.max(9, Math.round(side * 0.1));
  const lineHeight = size * 1.2;
  const artistSize = Math.max(8, Math.round(size * 0.78));
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${size}px ${scene.fonts.sans}`;
  const lines = wrapText(disc.album, maxWidth, 3, (s) => ctx.measureText(s).width);
  ctx.font = `500 ${artistSize}px ${scene.fonts.sans}`;
  const artist = disc.artist && side >= 72 ? wrapText(disc.artist, maxWidth, 1, (s) => ctx.measureText(s).width)[0] : null;
  const gap = artist ? artistSize * 0.6 : 0;
  const block = lines.length * lineHeight + (artist ? gap + artistSize * 1.2 : 0);
  let cy = r.y + r.h / 2 - block / 2 + lineHeight / 2;
  ctx.font = `700 ${size}px ${scene.fonts.sans}`;
  ctx.fillStyle = scene.theme.ink;
  for (const line of lines) {
    ctx.fillText(line, r.x + side / 2, cy);
    cy += lineHeight;
  }
  if (artist) {
    ctx.font = `500 ${artistSize}px ${scene.fonts.sans}`;
    ctx.fillStyle = scene.theme.soft;
    ctx.fillText(artist, r.x + side / 2, cy - lineHeight / 2 + gap + (artistSize * 1.2) / 2);
  }
  ctx.restore();
}

function drawPlus(ctx: Ctx, r: { x: number; y: number; w: number; h: number }, color: string) {
  const arm = r.w / 9;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.5, r.w / 40);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
  ctx.restore();
}

/** Número (DM Mono, na cor de destaque), disco em negrito e o artista mais claro, se couber. */
function drawLegend(ctx: Ctx, scene: CaixoteScene) {
  const { layout: l, theme: t, fonts } = scene;
  if (!l.legend) return;
  const size = l.legend.fontSize;
  const measure = (s: string) => ctx.measureText(s).width;
  for (const line of l.legend.lines) {
    ctx.font = `500 ${size * 0.86}px ${fonts.mono}`;
    ctx.fillStyle = t.accent;
    ctx.fillText(String(line.index + 1).padStart(2, "0"), line.x, line.y);

    const disc = scene.discs[line.index];
    if (!disc) {
      ctx.font = `500 ${size}px ${fonts.sans}`;
      ctx.fillStyle = t.empty;
      ctx.fillText("—", line.textX, line.y);
      continue;
    }
    ctx.font = `700 ${size}px ${fonts.sans}`;
    ctx.fillStyle = t.ink;
    const album = truncateText(disc.album, line.maxWidth, measure);
    ctx.fillText(album, line.textX, line.y);

    const used = measure(`${album}  `);
    const room = line.maxWidth - used;
    if (disc.artist && room > size * 2.5) {
      ctx.font = `500 ${size}px ${fonts.sans}`;
      ctx.fillStyle = t.soft;
      ctx.fillText(truncateText(disc.artist, room, measure), line.textX + used, line.y);
    }
  }
}

/** Só o endereço do site, discreto, no canto de baixo à direita (sem o logo: o caixote é da pessoa). */
function drawFooter(ctx: Ctx, scene: CaixoteScene) {
  const { layout: l, theme: t, fonts } = scene;
  const f = l.footer;
  ctx.save();
  ctx.font = `500 ${Math.round(f.size * 0.68)}px ${fonts.mono}`;
  ctx.fillStyle = t.soft;
  ctx.textAlign = "right";
  ctx.fillText(SITE_HOST, f.right, f.baseline);
  ctx.restore();
}

/** Desfoque por redução (desenha pequeno e amplia): funciona também onde `ctx.filter` não existe. */
const BLUR_FACTOR = { 1: 14, 2: 34 } as const;

/** A imagem cobre o fundo inteiro (corta as sobras, sem distorcer). */
function drawBackgroundImage(ctx: Ctx, img: HTMLImageElement, width: number, height: number, blur: 0 | 1 | 2) {
  const k = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const dw = img.naturalWidth * k;
  const dh = img.naturalHeight * k;
  const dx = (width - dw) / 2;
  const dy = (height - dh) / 2;
  if (blur === 0) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }
  const f = BLUR_FACTOR[blur];
  const small = document.createElement("canvas");
  small.width = Math.max(8, Math.round(width / f));
  small.height = Math.max(8, Math.round(height / f));
  const sctx = small.getContext("2d");
  if (!sctx) return;
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(img, dx / f, dy / f, dw / f, dh / f);
  // Amplia um pouco além da borda para o desfoque não clarear os cantos.
  ctx.drawImage(small, -width * 0.03, -height * 0.03, width * 1.06, height * 1.06);
}

/** Pixels de uma imagem reduzida a 16 x 16 (para medir claridade ou tirar a cor). */
export function samplePixels(img: HTMLImageElement): Uint8ClampedArray | null {
  try {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 16, 16);
    return ctx.getImageData(0, 0, 16, 16).data;
  } catch {
    return null; // imagem de outro domínio sem CORS: não dá para ler os pixels
  }
}

/** Claridade média de uma imagem (0 a 1). */
export function imageLuminance(img: HTMLImageElement): number {
  const px = samplePixels(img);
  return px ? averageLuminance(px) : 0;
}
