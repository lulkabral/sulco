// Funções puras das cenas do lado B (PLANO-BEATBACK.md, seção 5): o palpite e o line-up.

import { pressRng } from "./vinyl-splatter";

/**
 * As 3 opções do palpite: o nº 1 e dois outros do top 5, embaralhados com semente (a mesma
 * pessoa vê sempre a mesma ordem). Precisa de pelo menos 3 artistas.
 */
export function guessOptions(artists: readonly string[], seed: string): string[] | null {
  const top = artists.slice(0, 5);
  if (top.length < 3) return null;
  const r = pressRng(`palpite:${seed}`);
  const others = top.slice(1);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const opts = [top[0], others[0], others[1]];
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}

/** Tamanho do nome no line-up: `min(max, largura / (letras × 0,64))`, em cqw. */
export function lineupFit(name: string, width: number, max: number): number {
  const letters = Math.max(1, [...name].length);
  return Number(Math.min(max, width / (letters * 0.64)).toFixed(1));
}

/**
 * Título da música nº 1 no top: curto fica grande (7 cqw, até 2 linhas); longo diminui
 * (5 cqw, até 3 linhas). Assim o bloco nunca desce sobre a lista do nº 2 ao nº 5
 * (ex.: "Do Velho ao Novo, para Sempre Airão (2026)", que ocupava 4 linhas).
 */
export function topTitleFit(title: string): { size: number; lines: number } {
  return [...title].length <= 22 ? { size: 7, lines: 2 } : { size: 5, lines: 3 };
}

/** Tamanho máximo do nome do nº 2 ao nº 5 (o nome diminui a cada linha). */
export const LINEUP_MAX = [7.6, 7.2, 6.8, 6.4] as const;

/** "De cada N músicas que você ouviu, uma era deles": N arredondado, no mínimo 1. */
export function oneInEvery(artistPlays: number, totalPlays: number): number | null {
  if (artistPlays <= 0 || totalPlays <= 0) return null;
  return Math.max(1, Math.round(totalPlays / artistPlays));
}

/** Título limpo para listas: sem "(feat. …)", "[with …]", "(from …)" nem " - … Remaster…". */
export function cleanTitle(s: string): string {
  return s
    .replace(/\s*[([](feat\.?|ft\.|with|from)\s[^)\]]*[)\]]/i, "")
    .replace(/\s+-\s+.*remaster.*$/i, "")
    .trim();
}
