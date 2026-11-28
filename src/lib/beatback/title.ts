const ACCENT = new Set([".", "?", "…"]);

/** Separa o ponto final de um título (., ? ou …), que sai na cor de destaque da cena. */
export function splitTitleAccent(text: string): [string, string | null] {
  const last = text.slice(-1);
  return ACCENT.has(last) ? [text.slice(0, -1), last] : [text, null];
}
