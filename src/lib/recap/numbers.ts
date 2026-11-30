// Quais números aparecem na imagem do Recap. Puro, com teste.

import { DICTS } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { formatNumber } from "@/lib/format";

/**
 * - none: nenhum número (padrão: lembrar, não medir);
 * - scrobbles: total de scrobbles + reproduções de cada item;
 * - minutes: só os minutos do período (sem contagem de plays);
 * - both: scrobbles, minutos e reproduções de cada item.
 */
export const NUMBERS_MODES = ["none", "scrobbles", "minutes", "both"] as const;
export type NumbersMode = (typeof NUMBERS_MODES)[number];

export function isNumbersMode(value: unknown): value is NumbersMode {
  return typeof value === "string" && (NUMBERS_MODES as readonly string[]).includes(value);
}

/** Reproduções de cada item ("12 plays"): só nos modos com scrobbles. */
export function showsItemPlays(mode: NumbersMode): boolean {
  return mode === "scrobbles" || mode === "both";
}

/** Precisa estimar os minutos (custa consultas ao Last.fm)? */
export function wantsMinutes(mode: NumbersMode): boolean {
  return mode === "minutes" || mode === "both";
}

/**
 * Texto do total, conforme o modo: "564 scrobbles", "1.950 minutos" ou os dois.
 * null quando não há nada a mostrar (modo none, ou só minutos ainda não estimados).
 */
export function totalsText(
  d: { total: number; minutes: number | null },
  mode: NumbersMode,
  lang: Locale,
): string | null {
  const u = DICTS[lang].units;
  const parts: string[] = [];
  if (showsItemPlays(mode)) parts.push(`${formatNumber(d.total, lang)} ${u.scrobbles}`);
  if (wantsMinutes(mode) && d.minutes) parts.push(`${formatNumber(d.minutes, lang)} ${u.minutes}`);
  return parts.length ? parts.join("  ·  ") : null;
}
