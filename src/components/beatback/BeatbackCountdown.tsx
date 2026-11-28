"use client";

import { useBeatbackI18n } from "@/i18n/beatback/client";
import { useBeatbackCountdown } from "./useBeatbackCountdown";

export { useBeatbackCountdown };

type Props = {
  /** Estilo visual para encaixar tanto na página clara quanto no palco escuro. */
  variant?: "card" | "stage";
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Contagem regressiva até a estreia (30/11/2026, 00h de Brasília).
 * Calcula somente no cliente para respeitar `cacheComponents` e evitar erro de hidratação.
 */
export function BeatbackCountdown({ variant = "card" }: Props) {
  const { b } = useBeatbackI18n();
  const parts = useBeatbackCountdown();

  const isStage = variant === "stage";
  const pillClass = isStage
    ? "border-stage-line bg-stage-card text-stage-ink"
    : "border-line bg-card text-ink";
  const labelClass = isStage ? "text-stage-soft" : "text-soft";
  const accentClass = isStage ? "text-amber" : "text-terra-text";

  if (!parts) {
    return (
      <div className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs ${pillClass}`}>
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={labelClass}>{b.landing.countdownTitle}</span>
      </div>
    );
  }

  if (parts.done) {
    return (
      <div className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${pillClass}`}>
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={accentClass}>{b.landing.countdownLive}</span>
      </div>
    );
  }

  const u = b.landing.countdownUnits;
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border px-3.5 py-1.5 text-xs ${pillClass}`}
    >
      <span className="inline-flex items-center gap-2">
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={labelClass}>{b.landing.countdownTitle}</span>
      </span>
      <span className={`font-semibold tabular-nums ${accentClass}`}>
        {parts.days}
        {u.d} {pad(parts.hours)}
        {u.h} {pad(parts.minutes)}
        {u.m} {pad(parts.seconds)}
        {u.s}
      </span>
    </div>
  );
}
