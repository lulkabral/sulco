"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { thumbUrl } from "@/lib/grid/layout";
import type { TrendingCover } from "@/lib/trending";

/** Quantas capas da vitrine aparecem na mini grade (3×3). */
const MINI = 9;

/**
 * Faixa do Caixote na página inicial: uma mini grade com as capas da vitrine e o convite
 * para montar o próprio top. Fica logo depois da prateleira, na coluna do texto (no celular,
 * antes do palco; no computador, ao lado dele, sem deixar espaço vazio embaixo da prateleira).
 */
export function HomeCaixoteBanner({ covers, id, className = "" }: { covers: TrendingCover[]; id: string; className?: string }) {
  const { t, href } = useI18n();
  const h = t.home;
  const mini = covers.slice(0, MINI);

  return (
    <section aria-labelledby={id} className={className}>
      <Link
        href={href("/caixote")}
        className="group mx-auto grid max-w-[69rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[26px] border border-line bg-card p-4 transition-colors duration-200 ease-smooth hover:border-terra/60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terra sm:gap-6 sm:p-5"
      >
        <div
          aria-hidden
          className="grid size-24 shrink-0 grid-cols-3 gap-1 rounded-xl bg-card-2 p-1.5 shadow-lg ring-1 ring-line transition-transform duration-300 ease-smooth motion-safe:group-hover:-rotate-2 sm:size-32 sm:gap-1.5 sm:p-2"
        >
          {Array.from({ length: MINI }, (_, i) =>
            mini[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={thumbUrl(mini[i].imageUrl)} alt="" loading="lazy" className="aspect-square size-full rounded-[3px] object-cover" />
            ) : (
              <span key={i} className="aspect-square rounded-[3px] bg-line" />
            ),
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2 sm:gap-3">
          <p className="text-[11px] font-bold tracking-[0.12em] text-terra-text uppercase">{h.caixoteKicker}</p>
          <h2 id={id} className="text-xl leading-[1.05] font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
            {h.caixoteTitle}
          </h2>
          <p className="hidden max-w-md text-sm text-soft sm:block">{h.caixoteBody}</p>
          <span className="mt-1 inline-flex items-center gap-2 rounded-full bg-cta px-4 whitespace-nowrap py-2.5 text-sm font-bold text-cta-ink transition duration-200 ease-smooth group-hover:bg-cta-hover">
            {h.caixoteCta} <span aria-hidden>→</span>
          </span>
        </div>
        <p className="col-span-2 text-sm text-soft sm:hidden">{h.caixoteBody}</p>
      </Link>
    </section>
  );
}
