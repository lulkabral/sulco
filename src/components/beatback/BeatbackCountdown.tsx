"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";
import { BEATBACK_LAUNCH_MS, countdownParts } from "@/lib/beatback/dates";

type Props = {
  /** Estilo visual para encaixar tanto na página clara quanto no palco escuro. */
  variant?: "card" | "stage";
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

// Relógio compartilhado por segundo (só roda no navegador enquanto houver componente montado).
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let currentSecond = 0;

function subscribeClock(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === null && typeof window !== "undefined") {
    currentSecond = Math.floor(Date.now() / 1000) * 1000;
    timer = setInterval(() => {
      currentSecond = Math.floor(Date.now() / 1000) * 1000;
      listeners.forEach((fn) => fn());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getClientNow(): number {
  if (currentSecond === 0 && typeof window !== "undefined") {
    currentSecond = Math.floor(Date.now() / 1000) * 1000;
  }
  return currentSecond;
}

/** Hook cliente com a contagem regressiva até 01/12/2026 (null no SSR para evitar erro de hidratação). */
export function useBeatbackCountdown() {
  const nowMs = useSyncExternalStore(subscribeClock, getClientNow, () => null);
  return nowMs === null ? null : countdownParts(nowMs, BEATBACK_LAUNCH_MS);
}

/**
 * Contagem regressiva até 01/12/2026 00:00 (BRT).
 * Calcula somente no cliente para respeitar `cacheComponents` e evitar erro de hidratação.
 */
export function BeatbackCountdown({ variant = "card" }: Props) {
  const { t } = useI18n();
  const parts = useBeatbackCountdown();

  const isStage = variant === "stage";
  const pillClass = isStage
    ? "border-stage-line bg-stage-card text-stage-ink"
    : "border-line bg-card text-ink";
  const labelClass = isStage ? "text-stage-soft" : "text-soft";
  const accentClass = isStage ? "text-amber" : "text-terra-text";

  if (!parts) {
    return (
      <div className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 font-mono text-xs ${pillClass}`}>
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={labelClass}>{t.beatback.landing.countdownTitle}</span>
      </div>
    );
  }

  if (parts.done) {
    return (
      <div className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-medium ${pillClass}`}>
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={accentClass}>{t.beatback.landing.countdownLive}</span>
      </div>
    );
  }

  const u = t.beatback.landing.countdownUnits;
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border px-3.5 py-1.5 font-mono text-xs tabular-nums ${pillClass}`}
    >
      <span className="inline-flex items-center gap-2">
        <span className="size-2 rounded-full bg-amber" aria-hidden />
        <span className={labelClass}>{t.beatback.landing.countdownTitle}</span>
      </span>
      <span className={`font-semibold ${accentClass}`}>
        {parts.days}
        {u.d} {pad(parts.hours)}
        {u.h} {pad(parts.minutes)}
        {u.m} {pad(parts.seconds)}
        {u.s}
      </span>
    </div>
  );
}
