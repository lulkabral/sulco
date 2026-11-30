import { coverUrl } from "@/lib/grid/layout";

const isGif = (url: string) => /\.gif(?:$|\?)/i.test(url);
const isDeezer = (url: string) => /^https:\/\/[a-z0-9.-]*dzcdn\.net\//i.test(url);

/**
 * Versão maior da capa ou da foto para a tela do Beatback (prints nítidos em celular de tela densa).
 * Deezer: 1000x1000 (máximo da CDN). Last.fm: 600x600 (a original pesa vários MB).
 * GIF e endereços sem tamanho reconhecido voltam iguais. Pura, com teste.
 */
export function sharpImage(url: string): string {
  if (isGif(url)) return url;
  return coverUrl(url, isDeezer(url) ? "original" : 600);
}
