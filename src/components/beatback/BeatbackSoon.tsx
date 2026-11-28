"use client";

import Link from "next/link";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { BigCountdown } from "./BigCountdown";
import { useBeatbackCountdown } from "./useBeatbackCountdown";

/**
 * O que aparece em /beatback/u/... antes da estreia (o servidor nem começa a carregar os dados).
 * Quando a contagem zera, um botão recarrega a página e o Beatback abre.
 */
export function BeatbackSoon() {
  const { b, href } = useBeatbackI18n();
  const parts = useBeatbackCountdown();
  const t = b.soon;
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-8">
      <div className="flex flex-col gap-5 rounded-[28px] bg-[#2B4BFF] p-6 text-[#FFF6E8] sm:p-8">
        <p className="text-[11px] font-bold tracking-[0.12em] text-[#FFB21E] uppercase">{t.kicker}</p>
        <h1 className="text-3xl leading-[0.95] font-extrabold tracking-[-0.04em] sm:text-4xl">{t.title}</h1>
        <p className="text-sm leading-relaxed text-[#FFF6E8]/90">{t.body}</p>
        <BigCountdown
          units={b.landing.countdownUnitsLong}
          label={b.landing.countdownTitle}
          className="grid grid-cols-4 gap-2"
          cellClassName="flex flex-col items-center rounded-2xl bg-[#FFF6E8] px-1 py-3 text-[#0D0D12]"
          numClassName="text-3xl leading-none font-extrabold tracking-[-0.04em] tabular-nums sm:text-4xl"
          unitClassName="mt-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase opacity-70"
        />
        {parts?.done ? (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="self-start rounded-full bg-[#FFB21E] px-5 py-2.5 text-sm font-bold text-[#0D0D12]"
          >
            {t.ready}
          </button>
        ) : (
          <Link href={href("/beatback")} className="self-start rounded-full bg-[#FFF6E8] px-5 py-2.5 text-sm font-bold text-[#2B4BFF]">
            {t.back} <span aria-hidden>→</span>
          </Link>
        )}
      </div>
    </div>
  );
}
