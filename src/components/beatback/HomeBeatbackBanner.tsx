"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { BigCountdown } from "./BigCountdown";
import { useBeatbackCountdown } from "./useBeatbackCountdown";

/**
 * Destaque do Beatback 2026 logo abaixo do topo da página inicial, nas cores do Beatback
 * (cobalto, creme, âmbar e rosa):
 * - antes da estreia (30/11/2026, 09h de Brasília): "vem aí", contagem grande e link da prévia;
 * - depois: vira o convite "já está no ar", com o link para ouvir o ano.
 * Como a estreia já passou, o servidor (que não sabe a hora) manda direto a versão "já está no ar":
 * assim a faixa não muda de tamanho depois que a página aparece.
 */
export function HomeBeatbackBanner() {
  const { t, href } = useI18n();
  const parts = useBeatbackCountdown();
  const b = t.beatbackBanner;
  const live = parts?.done !== false;

  return (
    <section aria-labelledby="beatback-teaser" className="relative overflow-hidden bg-[#2B4BFF] text-[#FFF6E8]">
      {/* Disco decorativo girando devagar (parado com movimento reduzido). */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-[17rem] -bottom-[17rem] hidden size-[34rem] rounded-full opacity-60 motion-safe:animate-[spin_18s_linear_infinite] lg:block"
        style={{
          background:
            "radial-gradient(circle, #FF4FA3 0 15%, #0D0D12 15.4% 16.4%, transparent 16.6%), repeating-radial-gradient(circle, #1d33c9 0 3px, #2441e8 3px 7px)",
        }}
      >
        <span className="absolute top-[38%] left-1/2 h-[5%] w-[3%] -translate-x-1/2 rounded-full bg-[#FFB21E]" />
      </div>

      <div className="relative mx-auto grid max-w-[88rem] gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10 lg:px-10">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#FFB21E] px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-[#0D0D12] uppercase">
            <span className="size-1.5 rounded-full bg-[#0D0D12]" aria-hidden />
            {live ? b.liveKicker : b.kicker}
          </p>
          <h2 id="beatback-teaser" className="mt-3 text-[2.1rem] leading-[0.95] font-extrabold tracking-[-0.04em] sm:text-5xl">
            {live ? b.liveTitle : b.title}
            <span className="text-[#FF4FA3]">.</span>
          </h2>
          <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#FFF6E8]/90 sm:text-base">{live ? b.liveBody : b.body}</p>
          <Link
            href={href("/beatback")}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FFF6E8] px-5 py-2.5 text-sm font-bold text-[#2B4BFF] transition hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#FFB21E]"
          >
            {live ? b.liveCta : b.cta}
            <span aria-hidden>→</span>
          </Link>
        </div>

        {!live && (
          <BigCountdown
            units={b.units}
            label={b.countdownLabel}
            className="grid grid-cols-4 gap-2 sm:gap-3"
            cellClassName="flex min-w-0 flex-col items-center rounded-2xl bg-[#0D0D12]/30 px-2 py-2.5 ring-1 ring-[#FFF6E8]/15 sm:min-w-[5.5rem] sm:px-4 sm:py-3.5"
            numClassName="text-[2rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-5xl"
            unitClassName="mt-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#FFF6E8]/75 uppercase sm:text-[11px]"
          />
        )}
      </div>
    </section>
  );
}
