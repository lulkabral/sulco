import type { Locale } from "@/i18n/config";
import { DICTS } from "@/i18n";
// Período livre escolhido dia a dia ("do dia 10 ao dia 20 de outubro").
// No endereço: ?period=AAAA-MM-DD_AAAA-MM-DD (ex.: ?period=2026-10-10_2026-10-20).

/** Maior período livre, em dias (a rota de gráficos aceita até 1 ano). */
export const MAX_RANGE_DAYS = 366;

/** Até quantos dias o período é somado pelos scrobbles (exato, como o mês); acima, pelos gráficos. */
export const SCROBBLE_RANGE_DAYS = 31;

/** Um dia do calendário, sem fuso: { year: 2026, month: 10, day: 20 } (mês de 1 a 12). */
export type CalendarDay = { year: number; month: number; day: number };

export type DayRange = { start: CalendarDay; end: CalendarDay };

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const RANGE_RE = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/;

/** "2026-10-20" -> { year: 2026, month: 10, day: 20 }. Data que não existe (31/02) -> null. */
export function parseDayId(raw: string | null | undefined): CalendarDay | null {
  const m = DAY_RE.exec(raw ?? "");
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < 2002 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  if (day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** { year: 2026, month: 10, day: 5 } -> "2026-10-05". */
export function dayId(d: CalendarDay): string {
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

/** Quantos dias tem o mês (mês de 1 a 12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Número do dia contado desde 1/1/1970 (para comparar e contar dias sem fuso). */
export function dayNumber(d: CalendarDay): number {
  return Date.UTC(d.year, d.month - 1, d.day) / 86_400_000;
}

/** O contrário de `dayNumber`. */
export function fromDayNumber(n: number): CalendarDay {
  const date = new Date(n * 86_400_000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Quantos dias o período tem, contando o primeiro e o último (10 a 20 = 11 dias). */
export function rangeDays(r: DayRange): number {
  return dayNumber(r.end) - dayNumber(r.start) + 1;
}

/** Monta o valor do endereço: "2026-10-10_2026-10-20". */
export function dayRangeId(start: CalendarDay, end: CalendarDay): string {
  return `${dayId(start)}_${dayId(end)}`;
}

/**
 * "2026-10-10_2026-10-20" -> { start, end }. Datas que não existem, fim antes do começo
 * ou mais de `MAX_RANGE_DAYS` dias -> null.
 */
export function parseDayRangeId(raw: string | null | undefined): DayRange | null {
  const m = RANGE_RE.exec(raw ?? "");
  if (!m) return null;
  const start = parseDayId(m[1]);
  const end = parseDayId(m[2]);
  if (!start || !end) return null;
  const range = { start, end };
  const days = rangeDays(range);
  return days >= 1 && days <= MAX_RANGE_DAYS ? range : null;
}

/** O dia de um timestamp (segundos) no calendário UTC. */
function utcDay(unixSeconds: number): CalendarDay {
  return fromDayNumber(Math.floor(unixSeconds / 86_400));
}

/**
 * O servidor aceita o período? Ele não sabe o fuso de quem pede, então dá 1 dia de folga
 * para cada lado: começo a partir da véspera do cadastro (`registeredAt`) e fim até amanhã (UTC).
 */
export function isDayRangeAllowed(raw: string | null | undefined, registeredAt: number, now: Date): boolean {
  const range = parseDayRangeId(raw);
  if (!range) return false;
  const today = dayNumber(utcDay(now.getTime() / 1000));
  if (dayNumber(range.end) > today + 1) return false;
  if (registeredAt > 0 && dayNumber(range.start) < dayNumber(utcDay(registeredAt)) - 1) return false;
  return true;
}

/** Bloco de arredondamento do "agora" (o mesmo dos períodos: o cache funciona). */
const STEP = 600;

/**
 * Começo e fim do período em timestamps UNIX (segundos), no fuso do aparelho:
 * meia-noite do primeiro dia até o último segundo do último dia.
 * Se o último dia ainda não acabou, o fim é "agora" (arredondado em 10 min).
 */
export function dayRangeTimestamps(
  raw: string,
  nowSeconds: number,
): { from: number; to: number; ongoing: boolean } | null {
  const range = parseDayRangeId(raw);
  if (!range) return null;
  const { start, end } = range;
  const from = new Date(start.year, start.month - 1, start.day).getTime() / 1000;
  const endOfDay = new Date(end.year, end.month - 1, end.day + 1).getTime() / 1000 - 1;
  const now = Math.floor(nowSeconds / STEP) * STEP;
  if (from >= now) return null;
  return endOfDay < now ? { from, to: endOfDay, ongoing: false } : { from, to: now, ongoing: true };
}

/** Somado pelos scrobbles (até 31 dias) ou pelos gráficos do Last.fm (mais que isso)? */
export function usesScrobbles(raw: string): boolean {
  const range = parseDayRangeId(raw);
  return range !== null && rangeDays(range) <= SCROBBLE_RANGE_DAYS;
}

/**
 * Nome do período para a tela e a imagem, no mesmo jeito da linha de datas do recap:
 * "10 – 20 out 2026", "28 set – 5 out 2026", "28 dez 2025 – 3 jan 2026", ou "10 out 2026".
 */
export function dayRangeLabel(raw: string, lang: Locale = "pt"): string {
  const range = parseDayRangeId(raw);
  if (!range) return "";
  const months = DICTS[lang].periods.monthsShort;
  const { start: a, end: b } = range;
  const end = `${b.day} ${months[b.month - 1]} ${b.year}`;
  if (a.year !== b.year) return `${a.day} ${months[a.month - 1]} ${a.year} – ${end}`;
  if (a.month !== b.month) return `${a.day} ${months[a.month - 1]} – ${end}`;
  if (a.day !== b.day) return `${a.day} – ${end}`;
  return end;
}

/**
 * Rótulo curto para o botão "período ▾": "10–20 out", "28 set–5 out", "28 dez–3 jan".
 * O ano só aparece quando o fim não é do ano corrente: "10–20 out 2025".
 */
export function dayRangeShortLabel(raw: string, currentYear: number, lang: Locale = "pt"): string {
  const range = parseDayRangeId(raw);
  if (!range) return "";
  const months = DICTS[lang].periods.monthsShort;
  const { start: a, end: b } = range;
  const tail = `${b.day} ${months[b.month - 1]}`;
  const text =
    a.month === b.month && a.year === b.year
      ? a.day === b.day
        ? tail
        : `${a.day}–${tail}`
      : `${a.day} ${months[a.month - 1]}–${tail}`;
  return b.year === currentYear ? text : `${text} ${b.year}`;
}

/** Rótulo curtinho do bloco do Mosaico: "11 DIAS", "1 DIA" ("11 DAYS", "11 DÍAS"). */
export function dayRangeTag(raw: string, lang: Locale = "pt"): string {
  const range = parseDayRangeId(raw);
  return range ? DICTS[lang].periods.daysTag(rangeDays(range)) : "";
}

/** Por que os dias escolhidos não valem: fim antes do começo, mais de 1 ano ou fora do permitido. */
export type DayRangeProblem = "order" | "tooLong" | "outside";

/**
 * Confere os campos "De" e "Até" ("AAAA-MM-DD") entre `min` (cadastro) e `max` (hoje).
 * Campo vazio ou inválido -> "incomplete"; tudo certo -> null.
 */
export function checkDayRange(
  start: string,
  end: string,
  min: string,
  max: string,
): DayRangeProblem | "incomplete" | null {
  const a = parseDayId(start);
  const b = parseDayId(end);
  if (!a || !b) return "incomplete";
  const lo = parseDayId(min);
  const hi = parseDayId(max);
  if ((lo && dayNumber(a) < dayNumber(lo)) || (hi && dayNumber(b) > dayNumber(hi))) return "outside";
  if (dayNumber(b) < dayNumber(a)) return "order";
  if (rangeDays({ start: a, end: b }) > MAX_RANGE_DAYS) return "tooLong";
  return null;
}
