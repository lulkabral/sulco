"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { useBeatbackCountdown } from "./BeatbackCountdown";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Faixa discreta no topo da página inicial:
 * - Antes de 01/12/2026: contagem regressiva até a estreia do Beatback 2026 + atalho de prévia.
 * - A partir de 01/12/2026: vira automaticamente o convite direto "Beatback 2026 no ar".
 */
export function HomeBeatbackBanner() {
  const { t, href } = useI18n();
  const parts = useBeatbackCountdown();
  const b = t.beatback.banner;
  const u = t.beatback.landing.countdownUnits;

  const isLive = parts?.done === true;

  return (
    <div className="border-b border-stage-line bg-stage text-stage-ink">
      <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 text-xs sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="inline-flex items-center gap-2 font-semibold text-stage-ink">
            <span className="size-2 shrink-0 rounded-full bg-amber" aria-hidden />
            <span>{isLive ? b.live : b.before}</span>
          </span>
          {parts && !parts.done && (
            <span className="font-mono text-[11px] font-medium text-amber tabular-nums">
              {parts.days}
              {u.d} {pad(parts.hours)}
              {u.h} {pad(parts.minutes)}
              {u.m} {pad(parts.seconds)}
              {u.s}
            </span>
          )}
        </div>

        <Link
          href={href("/beatback")}
          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber underline-offset-4 transition hover:underline"
        >
          <span>{isLive ? b.liveCta : b.beforeCta}</span>
          <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}
