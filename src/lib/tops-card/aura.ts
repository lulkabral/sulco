// Fundo "Aura" dos cards de Tops: duas manchas de luz desfocadas nas cores do card e um grão
// fino por cima, como uma foto de filme. Só nas paletas em que fica bonito.

import type { Palette } from "@/lib/recap/palettes";
import type { Ctx } from "@/lib/recap/helpers";
import { mixHex } from "./genre-colors";

export const TOPS_BACKGROUNDS = ["plain", "aura"] as const;
export type TopsBackground = (typeof TOPS_BACKGROUNDS)[number];

/** Paletas que aceitam a Aura (escolha do dono). */
export const AURA_PALETTE_IDS = ["preto", "papel", "esmeralda", "ceu"] as const;

export function auraAllowed(paletteId: string): boolean {
  return (AURA_PALETTE_IDS as readonly string[]).includes(paletteId);
}

/** Sorteio com semente: o mesmo usuário e período dão sempre o mesmo desenho. */
export function seededRandom(seed: string): () => number {
  let s = 0;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Onde ficam as duas manchas (centro e raios), em coordenadas do card. */
export function auraSpots(seed: string, width: number, height: number) {
  const r = seededRandom(seed);
  const k = height / 1920;
  return [
    { x: width * (0.18 + r() * 0.37), y: height * (0.26 + r() * 0.26), rx: 720, ry: 620 * k },
    { x: width * (0.55 + r() * 0.37), y: height * (0.62 + r() * 0.26), rx: 680, ry: 760 * k },
  ];
}

const hexToRgba = (hex: string, a: number) =>
  `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

/** Desenha a Aura por cima do fundo liso (antes do conteúdo do card). */
export function drawAura(ctx: Ctx, width: number, height: number, palette: Palette, seed: string): void {
  const [a, b] = auraSpots(seed, width, height);
  const second = mixHex(palette.accent, "#ff3d7f", 0.45);
  // Nas paletas claras a mancha precisa de um pouco mais de força para aparecer.
  const light = parseInt(palette.room.slice(1, 3), 16) > 160;
  const spots: [typeof a, string, number][] = [
    [a, palette.accent, light ? 0.34 : 0.42],
    [b, second, light ? 0.26 : 0.3],
  ];
  ctx.save();
  for (const [s, color, alpha] of spots) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, s.ry / s.rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s.rx);
    g.addColorStop(0, hexToRgba(color, alpha));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s.rx, -s.rx, s.rx * 2, s.rx * 2);
    ctx.restore();
  }
  drawGrain(ctx, width, height, seed);
  ctx.restore();
}

/** Grão fino: um ladrilho de ruído repetido, bem fraco. */
function drawGrain(ctx: Ctx, width: number, height: number, seed: string) {
  if (typeof document === "undefined") return;
  const size = 160;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext("2d");
  if (!tctx) return;
  const img = tctx.createImageData(size, size);
  const r = seededRandom(`grain-${seed}`);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(r() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
