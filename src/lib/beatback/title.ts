const ACCENT = new Set([".", "?", "…"]);

/** Separa o ponto final de um título (., ? ou …), que sai na cor de destaque da cena. */
export function splitTitleAccent(text: string): [string, string | null] {
  const last = text.slice(-1);
  return ACCENT.has(last) ? [text.slice(0, -1), last] : [text, null];
}

/**
 * Tamanho em `cqw` para números gigantes (`.giant`) dentro da margem de 86 cqw,
 * reduzindo conforme a quantidade de dígitos para nunca encostar ou vazar na borda.
 */
export function giantFit(text: string, maxCqw: number, maxWidth = 82): number {
  const units = [...text].reduce((sum, ch) => sum + (/[.,\s]/.test(ch) ? 0.28 : 0.56), 0);
  if (units <= 0) return maxCqw;
  return Math.min(maxCqw, Number((maxWidth / units).toFixed(2)));
}
