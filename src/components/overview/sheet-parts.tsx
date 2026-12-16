"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { formatNumber } from "@/lib/format";
import { Meter, OvImage, type OvItem } from "./parts";

/** Topo da ficha: a imagem inteira (sem corte) sobre um fundo borrado dela mesma. */
export function Head({ item, round = false }: { item: Pick<OvItem, "image" | "lookup" | "name">; round?: boolean }) {
  return (
    <div className="relative grid h-56 place-items-center overflow-hidden">
      <span aria-hidden className="absolute -inset-8 opacity-60 blur-2xl saturate-125">
        <OvImage image={item.image} lookup={item.lookup} name={item.name} size={174} className="size-full" />
      </span>
      <span aria-hidden className="absolute inset-0 bg-linear-to-b from-transparent from-45% to-card" />
      <span
        className={`relative z-10 -mt-4 block size-40 overflow-hidden shadow-[0_12px_30px_rgb(0_0_0/0.45)] ${round ? "rounded-full" : "rounded-2xl"}`}
      >
        <OvImage image={item.image} lookup={item.lookup} name={item.name} size={600} className="size-full text-5xl" />
      </span>
    </div>
  );
}

export function Body({ children }: { children: ReactNode }) {
  return <div className="relative z-10 -mt-6 px-5 pb-6">{children}</div>;
}

export function Kind({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center text-xs font-bold tracking-[0.06em] text-terra-text uppercase">{children}</span>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <h3 id="ov-sheet-title" className="mt-0.5 text-3xl leading-none font-extrabold tracking-tight break-words">
      {children}
    </h3>
  );
}

export function H4({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h4 className={`mt-4 mb-1.5 text-sm font-bold text-soft ${className}`}>{children}</h4>;
}

export function Facts({ items }: { items: ([string, string] | null)[] }) {
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      {items
        .filter((x): x is [string, string] => x !== null)
        .map(([value, label]) => (
          <div key={label} className="rounded-2xl bg-card-2 p-2.5">
            <b className="block text-xl leading-tight tabular-nums">{value}</b>
            <span className="text-xs text-soft">{label}</span>
          </div>
        ))}
    </div>
  );
}

export function Ranked({ rows, meter = false }: { rows: [string, number][]; meter?: boolean }) {
  const { lang } = useI18n();
  const max = rows[0]?.[1] ?? 0;
  return (
    <ol>
      {rows.map(([name, n], i) => (
        <li key={`${name}-${i}`} className="flex items-center gap-3 border-t border-rule py-2">
          <span className="w-5 shrink-0 text-right text-[13px] font-bold text-ink-faint tabular-nums">{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-bold">{name}</span>
            {meter && <Meter value={n} max={max} />}
          </span>
          <b className="shrink-0 text-[15px] tabular-nums">{formatNumber(n, lang)}</b>
        </li>
      ))}
    </ol>
  );
}

/**
 * Uma parte da ficha que não veio (o Last.fm falhou): diz isso e oferece "Tentar de novo",
 * em vez de mostrar números vazios como se fossem de verdade.
 */
export function PartError({ onRetry, className = "mt-2" }: { onRetry: () => void; className?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" className={`${className} flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-card-2 p-3`}>
      <p className="text-[15px] text-soft">{t.overview.sheet.favoritesError}</p>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-9 shrink-0 rounded-full border border-line px-3.5 text-[13px] font-semibold text-ink transition-colors duration-200 ease-smooth hover:border-ink-faint"
      >
        {t.errors.retry}
      </button>
    </div>
  );
}
