import { INTL_LOCALE, type Locale } from "@/i18n/config";
import { DICTS } from "@/i18n";

/**
 * Quando uma faixa de "Tocadas recentemente" tocou, em texto curto:
 * - menos de 1 minuto: "agora há pouco";
 * - menos de 1 hora: "há 5 min.";
 * - menos de 24 horas: "há 3 h";
 * - mais que isso: "03/12, 22:14" (curto para caber no celular; no fuso do aparelho ou no `timeZone` dado).
 */
export function formatPlayedAt(playedAt: number, nowSeconds: number, lang: Locale = "pt", timeZone?: string): string {
  const diff = Math.max(0, nowSeconds - playedAt);
  if (diff < 60) return DICTS[lang].recent.justNow;
  const relative = new Intl.RelativeTimeFormat(INTL_LOCALE[lang], { style: "short", numeric: "always" });
  if (diff < 3600) return relative.format(-Math.floor(diff / 60), "minute");
  if (diff < 86_400) return relative.format(-Math.floor(diff / 3600), "hour");
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(playedAt * 1000));
}
