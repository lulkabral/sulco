"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useI18n } from "@/i18n/client";
import { formatNumber } from "@/lib/format";
import type { TrendingCover } from "@/lib/trending";
import { OvImage } from "./overview/parts";

/**
 * Números fixos do exemplo (o palco é só uma amostra, marcada como "exemplo"): nenhuma
 * chamada à API, só as capas da vitrine que a página já carregou.
 */
const EXAMPLE = { scrobbles: 1284, hours: 71, artists: 186 };
const EXAMPLE_PLAYS = [212, 148, 121, 97, 64];
const EXAMPLE_DAYS = [3, 5, 2, 6, 8, 4, 1, 7, 9, 5, 3, 6, 10, 4, 2, 5, 7, 8, 3, 6, 4, 9, 11, 6, 3, 2, 5, 7, 4, 6];
/** Posição de cada artista do exemplo em cada período da ficha (nº 1 a nº 5 nos 30 dias). */
const EXAMPLE_RANKS = {
  "7day": [2, 1, 5, 3, 8],
  "1month": [1, 2, 3, 4, 5],
  "12month": [3, 6, 9, 12, 20],
  overall: [5, 11, 18, 24, 40],
} as const;
const STANDINGS = ["7day", "1month", "12month", "overall"] as const;
/** Quantos plays "desde sempre" o exemplo mostra, em relação aos do mês. */
const ALL_TIME_FACTOR = 9;

type Props = {
  covers: TrendingCover[];
  /** Disco escolhido na vitrine: vira a música do "Agora". */
  activeIndex: number;
  /** Cor de vinil de cada disco da vitrine (a mesma da prateleira). */
  vinylColors: (string | null)[];
};

/**
 * "Ver" no palco da página inicial: um pedaço da Visão geral do perfil, montado com as capas
 * da vitrine e números de exemplo. Tocar num artista abre uma ficha dentro do palco.
 */
export function HomeOverviewPreview({ covers, activeIndex, vinylColors }: Props) {
  const { lang, t } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const now = covers[activeIndex] ?? covers[0];
  const vinyl = vinylColors[activeIndex] ?? null;
  // Um artista por linha (a vitrine pode ter dois discos do mesmo artista).
  const artists = covers.filter((c, i) => covers.findIndex((x) => x.artist === c.artist) === i).slice(0, 5);
  const maxDay = Math.max(...EXAMPLE_DAYS);
  const open = openIndex === null ? null : artists[openIndex];

  useEffect(() => {
    if (openIndex === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openIndex]);

  function close() {
    setOpenIndex(null);
    opener.current?.focus();
  }

  if (!now) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
        <span className="text-xs text-stage-soft sm:text-sm">{t.home.seeCaption}</span>
        <ExampleTag />
      </div>

      {/* Agora: o disco escolhido na vitrine, com o vinil saindo da capa (como no perfil). */}
      <div className="flex items-center gap-4 rounded-2xl bg-stage-card p-3">
        <span aria-hidden className="relative block h-[72px] w-[104px] shrink-0">
          <span
            className="ov-record absolute top-[3px] left-9 block size-[66px] motion-safe:animate-[vinyl-spin_3s_linear_infinite]"
            style={vinyl ? ({ "--vc": vinyl } as CSSProperties) : undefined}
          />
          <span className="ov-shine absolute top-[3px] left-9 block size-[66px]" />
          <span className="relative z-10 block size-[72px] overflow-hidden rounded-md shadow-[3px_4px_10px_rgb(0_0_0/0.3)]">
            <OvImage image={now.imageUrl} name={now.name} size={300} className="size-full text-xl" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] text-terra-text uppercase">
            <i aria-hidden className="block size-2 rounded-full bg-terra motion-safe:animate-pulse" />
            {t.overview.nowPlaying}
          </span>
          <span className="mt-1 line-clamp-2 block text-lg leading-tight font-extrabold tracking-tight">{now.name}</span>
          <span className="block truncate text-sm text-stage-soft">{now.artist}</span>
        </span>
      </div>

      {/* Números do mês */}
      <dl className="grid grid-cols-3 gap-2">
        {[
          [formatNumber(EXAMPLE.scrobbles, lang), t.overview.scrobbles],
          [t.home.exampleHours(formatNumber(EXAMPLE.hours, lang)), t.home.exampleListening],
          [formatNumber(EXAMPLE.artists, lang), t.overview.artists],
        ].map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse rounded-2xl bg-stage-card px-3 py-2.5">
            <dt className="text-xs text-stage-soft">{label}</dt>
            <dd className="text-[22px] leading-tight font-extrabold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Dia a dia */}
      <div className="rounded-2xl bg-stage-card p-3">
        <p className="flex justify-between gap-2 text-xs font-bold text-stage-soft">
          <span>{t.overview.dayByDay}</span>
          <span className="font-semibold">{t.home.exampleLast30}</span>
        </p>
        <div aria-hidden className="mt-2 flex h-12 items-end gap-0.5">
          {EXAMPLE_DAYS.map((n, i) => (
            <i
              key={i}
              className={`block flex-1 rounded-[2px] bg-terra-text ${n < 4 ? "opacity-40" : "opacity-90"}`}
              style={{ height: `${(n / maxDay) * 100}%` }}
            />
          ))}
        </div>
      </div>

      {/* Top de artistas: cada linha abre a ficha */}
      <div className="rounded-2xl bg-stage-card p-2">
        <p className="flex justify-between gap-2 px-1.5 pt-1 text-xs font-bold text-stage-soft">
          <span>{t.lists.artists}</span>
          <span className="font-semibold">{t.overview.sheet.plays}</span>
        </p>
        <ol className="mt-1">
          {artists.map((a, i) => (
            <li key={a.artist}>
              <button
                type="button"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setOpenIndex(i);
                }}
                aria-label={t.overview.open(a.artist)}
                className="flex min-h-12 w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition-colors duration-200 ease-smooth hover:bg-stage-line/40"
              >
                <span className="w-4 shrink-0 text-center text-xs text-stage-soft tabular-nums">{i + 1}</span>
                <OvImage
                  image={a.imageUrl}
                  name={a.artist}
                  size={174}
                  className={`block shrink-0 rounded-full text-sm ${i === 0 ? "size-14" : "size-10"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate font-bold ${i === 0 ? "text-lg tracking-tight" : "text-[15px]"}`}>
                    {a.artist}
                  </span>
                  <Bar value={EXAMPLE_PLAYS[i]} max={EXAMPLE_PLAYS[0]} />
                </span>
                <span className="shrink-0 text-[13px] text-stage-soft tabular-nums">{EXAMPLE_PLAYS[i]}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-center text-xs text-stage-soft">{t.home.exampleTapArtist}</p>

      {/* Ficha do artista, subindo por cima do palco */}
      <div
        role="dialog"
        aria-modal="false"
        aria-label={open ? open.artist : t.overview.sheet.artist}
        inert={!open}
        className={
          "absolute inset-x-0 bottom-0 z-30 max-h-[88%] overflow-y-auto rounded-t-[22px] border-t border-stage-line bg-stage p-4 shadow-[0_-20px_40px_-20px_rgb(0_0_0/0.5)] transition-transform duration-300 ease-smooth motion-reduce:transition-none " +
          (open ? "translate-y-0" : "invisible translate-y-[105%]")
        }
      >
        {open && openIndex !== null && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stage-soft">{t.overview.sheet.artist}</span>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label={t.common.close}
                className="grid size-10 place-items-center rounded-full border border-stage-line bg-stage-card text-stage-ink"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <OvImage
              image={open.imageUrl}
              name={open.artist}
              size={600}
              className="mt-2.5 block aspect-[2/1] w-full rounded-2xl text-3xl"
              position="center 30%"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <h3 className="min-w-0 truncate text-[28px] leading-none font-extrabold tracking-[-0.04em]">{open.artist}</h3>
              <ExampleTag />
            </div>
            <div className="mt-3 rounded-2xl bg-stage-card p-3">
              <p className="text-3xl font-extrabold tracking-tight tabular-nums">
                {formatNumber(EXAMPLE_PLAYS[openIndex] * ALL_TIME_FACTOR, lang)}
              </p>
              <p className="text-xs text-stage-soft">{t.overview.sheet.allTime}</p>
            </div>
            <p className="mt-3 text-xs font-bold text-stage-soft">{t.overview.sheet.timeline}</p>
            <ul className="mt-1.5 grid gap-1.5">
              {STANDINGS.map((p) => {
                const rank = EXAMPLE_RANKS[p][openIndex];
                const current = p === "1month";
                return (
                  <li
                    key={p}
                    className={`grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-[13px] ${current ? "font-bold text-stage-ink" : "text-stage-soft"}`}
                  >
                    <span>{t.overview.sheet.standings[p]}</span>
                    <Bar value={Math.max(8, 100 - rank * 2)} max={100} />
                    <span className="text-right tabular-nums">{t.overview.sheet.rank(rank)}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function ExampleTag() {
  const { t } = useI18n();
  return (
    <span className="shrink-0 rounded-full border border-stage-line px-2 py-0.5 text-[10px] font-bold tracking-[0.1em] text-stage-soft uppercase">
      {t.home.exampleTag}
    </span>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <span aria-hidden className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-stage-line">
      <span className="block h-full rounded-full bg-terra-text" style={{ width: `${(value / max) * 100}%` }} />
    </span>
  );
}
