// Cores dos gêneros no card de Top Gêneros: as mesmas da Visão geral, ajustadas para ler no
// fundo da paleta escolhida.

import { contrastRatio } from "@/lib/recap/palettes";

/** Uma cor por posição (1º ao 5º), as mesmas da Visão geral. */
export const GENRE_CARD_COLORS = ["#e2683c", "#d9a441", "#7a8fd6", "#4fb39a", "#c46aa8"] as const;

/** Mistura duas cores #rrggbb (t = 0 é `a`, t = 1 é `b`). */
export function mixHex(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    "#" +
    [0, 1, 2]
      .map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Cor do gênero na posição `index`, puxada aos poucos para a cor do texto da paleta até ter
 * contraste `min` com o fundo (ex.: o laranja some no Tomate e fica mais claro).
 */
export function genreCardColor(index: number, room: string, ink: string, min = 4.5): string {
  const base = GENRE_CARD_COLORS[index % GENRE_CARD_COLORS.length];
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const c = mixHex(base, ink, Math.min(1, t));
    if (contrastRatio(c, room) >= min) return c;
  }
  return ink;
}
