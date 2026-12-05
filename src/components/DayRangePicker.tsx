"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  checkDayRange,
  dayId,
  dayRangeLabel,
  dayNumber,
  parseDayId,
  parseDayRangeId,
  type CalendarDay,
} from "@/lib/day-range";
import { userPageHref, type Tab } from "@/lib/tabs";

type Props = {
  username: string;
  tab: Tab;
  /** Período atual: se for um período livre, os campos já abrem com ele. */
  current: string;
  /** Cadastro no Last.fm (timestamp em segundos): o "De" não vai antes dele. */
  registeredAt: number;
  /** Volta para a grade de meses. */
  onBack: () => void;
};

/** Dia de uma data no fuso do aparelho. */
function localDay(date: Date): CalendarDay {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/**
 * "Escolher dias": dois campos de data, "De" e "Até", como no Last.fm. Cada um abre o
 * calendário do próprio aparelho (no celular, o do sistema), onde dá para pular de mês e ano.
 * "Ver período" leva a /u/USERNAME?period=AAAA-MM-DD_AAAA-MM-DD.
 * Só aparece depois de um toque em "Escolher dias", então "hoje" é sempre o do aparelho.
 */
export function DayRangePicker({ username, tab, current, registeredAt, onBack }: Props) {
  const { lang, t } = useI18n();
  const ids = useId();
  const chosen = parseDayRangeId(current);

  const [today] = useState(() => dayId(localDay(new Date())));
  const min = registeredAt > 0 ? dayId(localDay(new Date(registeredAt * 1000))) : "2002-01-01";
  // Abre com o período escolhido; senão, só o "Até" preenchido com hoje.
  const [start, setStart] = useState(chosen ? dayId(chosen.start) : "");
  const [end, setEnd] = useState(chosen ? dayId(chosen.end) : today);

  const problem = checkDayRange(start, end, min, today);
  const id = problem === null ? `${start}_${end}` : null;
  const message =
    problem === "order"
      ? t.profile.daysOrder
      : problem === "tooLong"
        ? t.profile.daysMax
        : problem === "outside"
          ? t.profile.daysOutside
          : null;
  const summary = id
    ? `${dayRangeLabel(id, lang)} · ${t.profile.daysCount(
        dayNumber(parseDayId(end)!) - dayNumber(parseDayId(start)!) + 1,
      )}`
    : null;

  const field =
    "mt-1.5 block h-11 w-full min-w-0 rounded-xl border border-line bg-card-2 px-3 text-sm text-ink tabular-nums transition-colors duration-200 ease-smooth focus:border-terra focus:outline-none focus-visible:ring-2 focus-visible:ring-terra/40";
  const label = "text-xs font-bold uppercase tracking-[0.1em] text-ink-faint";

  return (
    <section aria-labelledby={`${ids}-titulo`} className="border-t border-rule pt-4 sm:max-w-md">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-soft transition-colors duration-200 ease-smooth hover:text-ink"
        >
          ‹ {t.profile.backToMonths}
        </button>
        <h2 id={`${ids}-titulo`} className="text-xs font-bold uppercase tracking-[0.1em] text-ink-faint">
          {t.profile.daysHeading}
        </h2>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label htmlFor={`${ids}-de`} className={label}>
            {t.profile.daysFrom}
          </label>
          <input
            id={`${ids}-de`}
            type="date"
            value={start}
            min={min}
            max={end && end <= today ? end : today}
            onChange={(e) => setStart(e.target.value)}
            aria-invalid={problem === "order" || problem === "tooLong" || problem === "outside"}
            aria-describedby={`${ids}-aviso`}
            className={field}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${ids}-ate`} className={label}>
            {t.profile.daysTo}
          </label>
          <input
            id={`${ids}-ate`}
            type="date"
            value={end}
            min={start && start >= min ? start : min}
            max={today}
            onChange={(e) => setEnd(e.target.value)}
            aria-invalid={problem === "order" || problem === "tooLong" || problem === "outside"}
            aria-describedby={`${ids}-aviso`}
            className={field}
          />
        </div>
      </div>

      <p
        id={`${ids}-aviso`}
        aria-live="polite"
        className={"mt-3 min-h-5 text-sm " + (message ? "font-semibold text-terra-text" : "text-soft")}
      >
        {message ?? summary ?? t.profile.daysHint}
      </p>

      {id ? (
        <Link
          href={userPageHref(username, tab, id, lang)}
          prefetch={false}
          scroll={false}
          aria-current={id === current ? "page" : undefined}
          className="mt-3 block rounded-full border border-terra bg-terra py-2.5 text-center text-sm font-bold text-terra-ink transition duration-200 ease-smooth active:scale-[0.98]"
        >
          {t.profile.daysConfirm}
        </Link>
      ) : (
        <span
          aria-disabled
          className="mt-3 block rounded-full border border-line py-2.5 text-center text-sm font-semibold text-ink-faint/60"
        >
          {t.profile.daysConfirm}
        </span>
      )}
    </section>
  );
}
