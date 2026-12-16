// Textos da imagem do recap que mudam conforme o período escolhido.

import type { Locale } from "@/i18n/config";
import { DICTS } from "@/i18n";
import { formatDateRange, formatSince } from "@/lib/format";
import { dayRangeTag, parseDayRangeId } from "@/lib/day-range";
import { parseMonthId, parseYearId } from "@/lib/months";

/** "O álbum do mês", "O álbum da sua vida"... `period` é um período do Last.fm ou um mês "AAAA-MM". */
export function albumHeading(period: string, lang: Locale = "pt"): string {
  const t = DICTS[lang].canvas.albumOf;
  if (parseMonthId(period)) return t.month;
  if (parseYearId(period)) return t.year;
  switch (period) {
    case "overall":
      return t.life;
    case "7day":
      return t.week;
    case "1month":
      return t.month;
    case "12month":
      return t.year;
    default:
      return t.period;
  }
}

/** Rótulo curtinho para o bloco do Mosaico: "OUT 26", "7 DIAS", "11 DIAS" (período livre), "TUDO". */
export function shortTag(period: string, lang: Locale = "pt"): string {
  const t = DICTS[lang].periods;
  const month = parseMonthId(period);
  if (month) return `${t.monthsShort[month.month - 1].toUpperCase()} ${String(month.year).slice(2)}`;
  const year = parseYearId(period);
  if (year) return String(year);
  if (parseDayRangeId(period)) return dayRangeTag(period, lang);
  return t.tag[period] ?? "";
}

/** Linha das datas: "desde março de 2019" em "Todo o tempo"; senão, o intervalo. */
export function dateText(period: string, from: number, to: number, timeZone?: string, lang: Locale = "pt"): string {
  return period === "overall" ? formatSince(from, timeZone, lang) : formatDateRange(from, to, timeZone, lang);
}

/**
 * O título já diz as datas? Mês ("Setembro de 2026"), ano ("2025") e dias livres
 * ("10 – 20 out 2026") sim; os períodos que andam ("Últimos 30 dias", "Todo o tempo") não.
 * Quando diz, o Toca-discos não repete a linha das datas.
 */
export function titleShowsDates(period: string): boolean {
  return parseMonthId(period) !== null || parseYearId(period) !== null || parseDayRangeId(period) !== null;
}

/**
 * A palavra do período na Prensagem, que vira o logo do card: "setembro" (mês), "2025" (ano),
 * "30 dias", "11 dias"... (o resto, do rótulo curtinho em minúsculas).
 */
export function pressWord(period: string, lang: Locale = "pt"): string {
  const locale = lang === "pt" ? "pt-BR" : lang;
  const month = parseMonthId(period);
  if (month) {
    const name = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(Date.UTC(month.year, month.month - 1, 15));
    return name.toLocaleLowerCase(locale);
  }
  return shortTag(period, lang).toLocaleLowerCase(locale);
}
