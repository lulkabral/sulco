"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useI18n } from "@/i18n/client";
import { INTL_LOCALE } from "@/i18n/config";
import { countryFlag, countryName } from "@/lib/beatback/countries";
import type { BeatbackData } from "@/lib/beatback/loader";
import type { YearPaletteProfile } from "@/lib/beatback/stats";
import { formatNumber, formatPlays } from "@/lib/format";
import { coverUrl, thumbUrl } from "@/lib/grid/layout";
import { CountUp } from "./CountUp";
import { SplatterVinyl } from "./SplatterVinyl";

export type BeatbackSlideId =
  | "atmosphere"
  | "quarters"
  | "stack"
  | "duel"
  | "dna"
  | "album"
  | "obsession"
  | "backsleeve";

export type SceneTheme = {
  /** Fundo principal da cena (transita suavemente em 700 ms). */
  bg: string;
  /** True em cenas claras (ex.: Papel Creme do Duelo) para inverter o contraste do topo e rodapé. */
  light: boolean;
  /** Cor da borda externa do palco na cena. */
  border: string;
  /** Opcional: lavagem radial sutil puxada das capas reais do usuário. */
  useCoverWash?: boolean;
};

/**
 * Paleta editorial por capítulo (inspirada em capas Blue Note / Reid Miles + Teenage Engineering):
 * alternar entre Carvão, Terracota, Papel Creme e Meia-noite quebra a monotonia e guia o arco narrativo.
 */
export const SCENE_THEMES: Record<BeatbackSlideId, SceneTheme> = {
  atmosphere: { bg: "#15120F", light: false, border: "#2F2822", useCoverWash: true },
  quarters: { bg: "#1B1612", light: false, border: "#352C24" },
  stack: { bg: "#B83E16", light: false, border: "#D65A31" },
  duel: { bg: "#F4EEE3", light: true, border: "#CFC0A8" },
  dna: { bg: "#111626", light: false, border: "#283354" },
  album: { bg: "#161210", light: false, border: "#342B24", useCoverWash: true },
  obsession: { bg: "#19130E", light: false, border: "#372C21" },
  backsleeve: { bg: "#14110E", light: false, border: "#322A23" },
};

/** Arco narrativo de 8 cenas (ou 7 em contas novas sem 2025): começa pelo clima visual e guarda o #1 para o clímax. */
export function activeSlidesFor(data: BeatbackData): BeatbackSlideId[] {
  const scenes: BeatbackSlideId[] = ["atmosphere", "quarters", "stack"];
  if (data.yearDuel) scenes.push("duel");
  scenes.push("dna");
  if (data.albumOfYear) scenes.push("album");
  scenes.push("obsession", "backsleeve");
  return scenes;
}

type Props = {
  slideId: BeatbackSlideId;
  chapterNumber: number;
  direction: "next" | "prev";
  data: BeatbackData;
  palette: YearPaletteProfile;
  spinning: boolean;
  onReplay: () => void;
  onOpenExport: () => void;
};

function withChapter(eyebrow: string, num: number): string {
  const prefix = String(num).padStart(2, "0");
  return eyebrow.replace(/^\d{2}/, prefix);
}

function beatDelay(ms: number): CSSProperties {
  return { animationDelay: `${ms}ms` };
}

function formatHeight(cm: number, meters: number, intlLocale: string): string {
  if (cm >= 100) {
    return `${new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(meters)} m`;
  }
  return `${cm} cm`;
}

function formatWeight(kg: number, intlLocale: string): string {
  return new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(kg);
}

function CoverThumb({
  url,
  alt,
  className = "size-11 rounded-lg",
  lightSurface = false,
}: {
  url: string | null | undefined;
  alt: string;
  className?: string;
  lightSurface?: boolean;
}) {
  const borderClass = lightSurface ? "border-black/15 bg-black/5" : "border-white/15 bg-white/5";
  if (!url) {
    return (
      <div aria-hidden className={`flex shrink-0 items-center justify-center border ${borderClass} ${className}`}>
        <span className="size-3 rounded-full bg-amber/70" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={thumbUrl(url)}
      alt={alt}
      loading="eager"
      className={`shrink-0 border object-cover ${borderClass} ${className}`}
    />
  );
}

/**
 * Renderiza cada capítulo do Beatback 2026 em estética pôster/encarte em tela cheia:
 * tipografia editorial forte, zero excesso de caixinhas e entrada coreografada em 3 tempos.
 */
export function BeatbackSlideView({
  slideId,
  chapterNumber,
  direction,
  data,
  palette,
  spinning,
  onReplay,
  onOpenExport,
}: Props) {
  const { lang, t, href } = useI18n();
  const intlLocale = INTL_LOCALE[lang];
  const s = t.beatback.slides;
  const enterClass = direction === "next" ? "motion-safe:animate-story-next" : "motion-safe:animate-story-prev";

  // ---------- CENA 1: Abertura — O Clima do Seu 2026 (emocional, zero planilha) ----------
  if (slideId === "atmosphere") {
    const mood = s.pressing.moods[palette.mood];
    const leadCover = data.albumOfYear?.album.imageUrl ? thumbUrl(data.albumOfYear.album.imageUrl) : null;

    return (
      <div className={`flex flex-1 flex-col justify-between gap-5 ${enterClass}`}>
        <div className="space-y-2 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
            {withChapter(s.atmosphere.eyebrow, chapterNumber)}
          </p>
          <p className="text-base font-semibold text-white/75">{s.atmosphere.lead}</p>
          <h2 className="text-[2.1rem] font-extrabold leading-[0.98] tracking-[-0.04em] text-[#F4EEE6] sm:text-[2.45rem]">
            {mood.name}
            <span className="text-amber">.</span>
          </h2>
        </div>

        {/* Vinil Splatter centralizado como protagonista da abertura */}
        <div className="flex flex-col items-center gap-5 py-1 motion-safe:animate-beat-up" style={beatDelay(130)}>
          <SplatterVinyl
            swatches={palette.swatches}
            seed={data.user.username}
            centerCoverUrl={leadCover}
            spinning={spinning}
            className="size-48 sm:size-52"
          />

          {/* Régua limpa de pigmentos puxados das capas */}
          <div className="flex flex-wrap items-center justify-center gap-3" aria-label={s.pressing.paletteLabel}>
            {palette.swatches.slice(0, 5).map((hex) => (
              <div key={hex} className="flex flex-col items-center gap-1">
                <span className="size-5 rounded-full border border-white/25 shadow-sm" style={{ backgroundColor: hex }} />
                <span className="font-mono text-[9px] tracking-wider text-white/50">{hex}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 border-t border-white/12 pt-3.5 motion-safe:animate-beat-up" style={beatDelay(250)}>
          <p className="text-sm font-semibold leading-snug text-[#F4EEE6]">{mood.line}</p>
          <p className="text-xs leading-relaxed text-white/60">{s.atmosphere.story}</p>
        </div>
      </div>
    );
  }

  // ---------- CENA 2: De Jan a Dez — As 4 Fases Cronológicas ----------
  if (slideId === "quarters") {
    const { quarters } = data;
    const activeQs = quarters.quarters.filter((q) => q.totalPlays > 0 && q.topArtist);
    const firstLeader = activeQs[0]?.topArtist?.name ?? null;
    const lastLeader = activeQs[activeQs.length - 1]?.topArtist?.name ?? null;
    const storyLine =
      firstLeader && lastLeader
        ? firstLeader.toLowerCase() === lastLeader.toLowerCase()
          ? s.quarters.storySteady(firstLeader)
          : s.quarters.storyShift(firstLeader, lastLeader)
        : s.quarters.trajectories[quarters.trajectory];

    return (
      <div className={`flex flex-1 flex-col justify-between gap-4 ${enterClass}`}>
        <div className="space-y-1.5 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
            {withChapter(s.quarters.eyebrow, chapterNumber)}
          </p>
          <h2 className="text-2xl font-extrabold leading-[1.06] tracking-[-0.03em] text-[#F4EEE6] sm:text-[1.85rem]">
            {storyLine}
          </h2>
        </div>

        {/* Lista editorial limpa com divisórias finas (sem caixas repetitivas) */}
        <ol className="divide-y divide-white/10 border-y border-white/10">
          {quarters.quarters.map((q, idx) => {
            const cover = quarters.covers[q.id] ?? null;
            const barPct = q.totalPlays > 0 ? Math.max(10, Math.round(q.intensity * 100)) : 0;
            return (
              <li
                key={q.id}
                className="flex items-center gap-3 py-3 motion-safe:animate-beat-up"
                style={beatDelay(90 + idx * 80)}
              >
                <CoverThumb url={cover} alt={q.topArtist?.name ?? ""} className="size-11 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-white/50">
                      {s.quarters.labels[q.id]}
                    </span>
                    {q.isPeak && (
                      <span className="rounded-full bg-amber px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-ink">
                        {s.quarters.peakBadge}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2">
                    <p className="truncate text-[15px] font-extrabold text-[#F4EEE6]">
                      {q.topArtist ? q.topArtist.name : s.quarters.noData}
                    </p>
                    <span className="shrink-0 font-mono text-xs text-white/65 tabular-nums">
                      {formatNumber(q.totalPlays, lang)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full origin-left rounded-full motion-safe:animate-grow ${
                        q.isPeak ? "bg-amber" : "bg-[#E2693D]"
                      }`}
                      style={{ width: `${barPct}%`, animationDelay: `${180 + idx * 80}ms` }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <p
          className="text-xs leading-relaxed text-white/70 motion-safe:animate-beat-up"
          style={beatDelay(420)}
        >
          {s.quarters.trajectories[quarters.trajectory]}
        </p>
      </div>
    );
  }

  // ---------- CENA 3: O Peso Físico do Ano — Bloco Terracota Vibrante (Reid Miles) ----------
  if (slideId === "stack") {
    const { vinylStack, totals, yearDuel } = data;
    const heightLabel = formatHeight(vinylStack.heightCm, vinylStack.heightMeters, intlLocale);
    const weightLabel = formatWeight(vinylStack.weightKg, intlLocale);
    const visualDiscs = Math.max(7, Math.min(20, Math.round(Math.sqrt(Math.max(1, vinylStack.lps)) * 1.25)));
    const spineColors = ["#191512", "#2C221C", "#F4EEE3", "#191512", "#F7C137", "#2A1E17"];

    return (
      <div className={`flex flex-1 flex-col justify-between gap-4 ${enterClass}`}>
        <div className="space-y-1.5 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#FFF9F2]/80">
              {withChapter(s.stack.eyebrow, chapterNumber)}
            </p>
            {yearDuel && (
              <span className="rounded-full bg-[#191512]/85 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#F7C137] tabular-nums">
                {yearDuel.deltaPct > 0
                  ? s.stack.deltaUp(yearDuel.deltaPct)
                  : yearDuel.deltaPct < 0
                    ? s.stack.deltaDown(yearDuel.deltaPct)
                    : s.stack.deltaSame}
              </span>
            )}
          </div>
          <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] text-[#FFF9F2] sm:text-[1.9rem]">
            {s.stack.title}
          </h2>
        </div>

        {/* Protagonista: Torre de Vinis crescendo disco a disco + Contador gigante de LPs */}
        <div className="flex items-end gap-5 py-2 motion-safe:animate-beat-up" style={beatDelay(110)}>
          <div aria-hidden className="flex w-20 shrink-0 flex-col-reverse items-center gap-[3.5px]">
            {Array.from({ length: visualDiscs }).map((_, i) => {
              const color = spineColors[i % spineColors.length];
              const widthPct = 82 + ((i * 9) % 18);
              return (
                <div
                  key={i}
                  className="h-[7px] rounded-[2px] shadow-sm motion-safe:animate-tower-drop"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: color,
                    animationDelay: `${120 + i * 26}ms`,
                  }}
                />
              );
            })}
          </div>

          <div className="min-w-0 flex-1 space-y-2 pb-1">
            <div className="flex items-baseline gap-2">
              <CountUp
                value={vinylStack.lps}
                format={(n) => formatNumber(n, lang)}
                className="font-mono text-6xl font-extrabold leading-none tracking-[-0.04em] text-[#FFF9F2] tabular-nums sm:text-[4.25rem]"
              />
              <span className="font-mono text-lg font-bold uppercase tracking-wider text-[#F7C137]">
                {s.stack.lpsBare}
              </span>
            </div>
            <p className="font-mono text-sm font-semibold text-[#FFF9F2]/90 tabular-nums">
              {heightLabel} · {weightLabel} kg
            </p>
            <p className="text-base font-extrabold leading-snug text-[#FFF9F2]">
              {s.stack.tiers[vinylStack.tier]}
            </p>
          </div>
        </div>

        {/* Ficha técnica enxuta no rodapé (sem cara de tabela) */}
        <div
          className="space-y-1.5 border-t border-[#FFF9F2]/25 pt-3.5 motion-safe:animate-beat-up"
          style={beatDelay(260)}
        >
          <p className="font-mono text-xs font-semibold text-[#FFF9F2] tabular-nums">
            {s.stack.specLine(
              formatNumber(totals.plays, lang),
              formatNumber(vinylStack.minutes, lang),
              formatNumber(totals.uniqueArtists, lang),
            )}
          </p>
          <p className="font-mono text-[11px] text-[#FFF9F2]/75 tabular-nums">
            {formatNumber(vinylStack.hours, lang)} {s.stack.hours} ·{" "}
            {new Intl.NumberFormat(intlLocale).format(vinylStack.days)} {s.stack.days}
          </p>
        </div>
      </div>
    );
  }

  // ---------- CENA 4: Duelo 2025 → 2026 — Encarte Papel Creme Claro (alto contraste!) ----------
  if (slideId === "duel" && data.yearDuel) {
    const duel = data.yearDuel;
    const top26Cover = data.topArtists[0]?.imageUrl ?? null;
    const deltaSign = duel.deltaPct > 0 ? `+${duel.deltaPct}%` : `${duel.deltaPct}%`;

    return (
      <div className={`flex flex-1 flex-col justify-between gap-4 text-[#191512] ${enterClass}`}>
        <div className="space-y-1 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B83E16]">
            {withChapter(s.duel.eyebrow, chapterNumber)}
          </p>
          <h2 className="text-[1.75rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#191512] sm:text-[2rem]">
            {s.duel.title}
          </h2>
        </div>

        {/* Destaque principal da virada (#1 2025 vs #1 2026) */}
        <div className="border-y border-[#191512]/15 py-4 motion-safe:animate-beat-up" style={beatDelay(120)}>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#B83E16]">
            {duel.crown.type === "loyal" ? s.duel.loyalLabel : s.duel.handoffLabel}
          </p>

          {duel.crown.type === "loyal" ? (
            <div className="mt-3 flex items-center gap-3.5">
              <CoverThumb url={top26Cover} alt={duel.crown.artist} className="size-16 rounded-xl" lightSurface />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xl font-extrabold tracking-tight text-[#191512]">{duel.crown.artist}</p>
                <p className="mt-0.5 text-xs text-[#594F45]">{s.duel.loyalLine(duel.crown.artist)}</p>
                <p className="mt-1.5 font-mono text-[11px] font-semibold text-[#B83E16] tabular-nums">
                  2025: {formatNumber(duel.crown.plays2025, lang)} → 2026: {formatNumber(duel.crown.plays2026, lang)}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center gap-1">
                  <CoverThumb
                    url={duel.crownFromCover}
                    alt={duel.crown.fromArtist}
                    className="size-14 rounded-xl opacity-75"
                    lightSurface
                  />
                  <span className="font-mono text-[10px] text-[#594F45]">2025</span>
                </div>
                <span aria-hidden className="font-mono text-xl font-bold text-[#B83E16]">
                  →
                </span>
                <div className="flex flex-col items-center gap-1">
                  <CoverThumb
                    url={top26Cover}
                    alt={duel.crown.toArtist}
                    className="size-16 rounded-xl ring-2 ring-[#B83E16]"
                    lightSurface
                  />
                  <span className="font-mono text-[10px] font-bold text-[#B83E16]">2026</span>
                </div>
              </div>
              <p className="text-center text-sm font-extrabold text-[#191512]">
                {s.duel.handoffLine(duel.crown.fromArtist, duel.crown.toArtist)}
              </p>
            </div>
          )}
        </div>

        {/* Duas colunas editoriais limpas separadas por fio vertical */}
        <div className="grid grid-cols-2 divide-x divide-[#191512]/15 motion-safe:animate-beat-up" style={beatDelay(230)}>
          {duel.breakout && (
            <div className="flex min-w-0 flex-col gap-2 pr-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#B83E16]">
                {s.duel.breakoutLabel}
              </p>
              <div className="flex min-w-0 items-center gap-2">
                <CoverThumb
                  url={duel.breakoutCover}
                  alt={duel.breakout.name}
                  className="size-10 rounded-lg"
                  lightSurface
                />
                <p className="line-clamp-2 min-w-0 break-words text-sm font-extrabold leading-tight text-[#191512]">
                  {duel.breakout.name}
                </p>
              </div>
              <p className="font-mono text-[10px] text-[#594F45] tabular-nums">
                {duel.breakout.rank2025 === null
                  ? s.duel.breakoutNew(duel.breakout.rank2026)
                  : s.duel.breakoutClimb(duel.breakout.rank2025, duel.breakout.rank2026)}
              </p>
            </div>
          )}

          {duel.movedOn ? (
            <div className="flex min-w-0 flex-col gap-2 pl-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#594F45]">
                {s.duel.movedOnLabel}
              </p>
              <div className="flex min-w-0 items-center gap-2">
                <CoverThumb
                  url={duel.movedOnCover}
                  alt={duel.movedOn.name}
                  className="size-10 rounded-lg opacity-75"
                  lightSurface
                />
                <p className="line-clamp-2 min-w-0 break-words text-sm font-extrabold leading-tight text-[#191512]">
                  {duel.movedOn.name}
                </p>
              </div>
              <p className="font-mono text-[10px] text-[#594F45] tabular-nums">
                {s.duel.movedOnLine(duel.movedOn.rank2025)}
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-1.5 pl-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#594F45]">
                {s.duel.freshLabel}
              </p>
              <p className="font-mono text-3xl font-extrabold text-[#B83E16] tabular-nums">{duel.newArtistsPct}%</p>
              <p className="text-[11px] leading-snug text-[#594F45]">{s.duel.freshValue(duel.newArtistsPct)}</p>
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[#191512]/15 pt-3 font-mono text-[11px] text-[#594F45] tabular-nums motion-safe:animate-beat-up"
          style={beatDelay(320)}
        >
          <span>{s.duel.yearChange(deltaSign)}</span>
          <span className="font-bold text-[#B83E16]">{s.duel.freshValue(duel.newArtistsPct)}</span>
        </div>
      </div>
    );
  }

  // ---------- CENA 5: DNA da Loja — Painel Hi-Fi Meia-noite (Dieter Rams / Teenage Engineering) ----------
  if (slideId === "dna") {
    const { recordShelf, passport, equalizer } = data;
    const arch = s.dna.archetypes[equalizer.archetype];
    const barItems: { key: keyof typeof equalizer.bars; value: number; color: string }[] = [
      { key: "obsession", value: equalizer.bars.obsession, color: "#E8A13A" },
      { key: "digging", value: equalizer.bars.digging, color: "#6FC3FF" },
      { key: "albumFocus", value: equalizer.bars.albumFocus, color: "#E8A13A" },
      { key: "discovery", value: equalizer.bars.discovery, color: "#6FC3FF" },
    ];

    return (
      <div className={`flex flex-1 flex-col justify-between gap-3.5 ${enterClass}`}>
        <div className="space-y-1 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#6FC3FF]">
            {withChapter(s.dna.eyebrow, chapterNumber)}
          </p>
          <h2 className="text-[1.75rem] font-extrabold leading-[1.04] tracking-[-0.03em] text-[#EEF2FF]">
            {arch.name}
          </h2>
          <p className="text-xs leading-relaxed text-[#A9B4D0]">{arch.line}</p>
        </div>

        {/* Equalizador Hi-Fi animado */}
        <div className="grid grid-cols-4 gap-3 border-y border-white/10 py-3.5 motion-safe:animate-beat-up" style={beatDelay(110)}>
          {barItems.map((b, idx) => (
            <div key={b.key} className="flex flex-col items-center gap-1.5">
              <div className="flex h-16 w-4 items-end overflow-hidden rounded-full bg-white/10 p-0.5">
                <div
                  className="w-full origin-bottom rounded-full motion-safe:animate-bar-rise"
                  style={{
                    height: `${Math.max(16, b.value)}%`,
                    backgroundColor: b.color,
                    animationDelay: `${140 + idx * 80}ms`,
                  }}
                />
              </div>
              <span className="font-mono text-xs font-bold text-[#EEF2FF] tabular-nums">{b.value}</span>
              <span className="truncate font-mono text-[9px] uppercase tracking-wider text-[#8E9AB8]">
                {s.dna.bars[b.key]}
              </span>
            </div>
          ))}
        </div>

        {/* Prateleira da Loja (Fader Garimpo <-> Mainstream + Achado da Caixa) */}
        {recordShelf && (
          <div className="space-y-2 motion-safe:animate-beat-up" style={beatDelay(220)}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-extrabold text-[#EEF2FF]">{s.dna.zones[recordShelf.zone].name}</p>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#6FC3FF]">
                {recordShelf.undergroundPct}% {s.dna.underground}
              </span>
            </div>
            <div className="relative h-2 w-full rounded-full bg-white/12">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#6FC3FF] to-amber"
                style={{ width: `${recordShelf.mainstreamPct}%` }}
              />
              <div
                className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#111626] bg-[#EEF2FF]"
                style={{ left: `${recordShelf.mainstreamPct}%` }}
              />
            </div>
            <div className="flex items-baseline justify-between gap-2 pt-0.5 text-xs">
              <span className="truncate text-[#A9B4D0]">
                <span className="font-mono text-[10px] uppercase text-amber">{s.dna.hiddenGem}: </span>
                <strong className="font-bold text-[#EEF2FF]">{recordShelf.hiddenGem.name}</strong>
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[#8E9AB8] tabular-nums">
                {s.dna.listeners(formatNumber(recordShelf.hiddenGem.listeners, lang))}
              </span>
            </div>
          </div>
        )}

        {/* Passaporte Musical */}
        {passport.totalCountries >= 2 && (
          <div className="space-y-1.5 border-t border-white/10 pt-3 motion-safe:animate-beat-up" style={beatDelay(310)}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#8E9AB8]">{s.dna.passportLabel}</span>
              <span className="font-mono text-[11px] font-bold text-[#6FC3FF]">
                {s.dna.passportCount(passport.totalCountries)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {passport.countries.slice(0, 5).map((c) => (
                <span
                  key={c.code}
                  className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-xs text-[#EEF2FF]"
                >
                  <span aria-hidden>{countryFlag(c.code)}</span>
                  <span>{countryName(c.code, intlLocale)}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- CENA 6: CLÍMAX 1 — O Disco que Morou no Prato (Álbum do Ano) ----------
  if (slideId === "album" && data.albumOfYear) {
    const lead = data.albumOfYear;
    const leadCover = lead.album.imageUrl ? coverUrl(lead.album.imageUrl, 300) : null;

    return (
      <div className={`flex flex-1 flex-col justify-between gap-4 ${enterClass}`}>
        <div className="space-y-1 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
            {withChapter(s.album.eyebrow, chapterNumber)}
          </p>
          <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] text-[#F4EEE6] sm:text-[1.85rem]">
            {s.album.lead}
          </h2>
        </div>

        {/* Capa gigante + Vinil Splatter deslizando suavemente de trás */}
        <div className="flex items-center justify-center py-2">
          <div className="relative flex items-center pr-16 sm:pr-20">
            <div className="relative z-10 size-44 overflow-hidden rounded-xl border border-white/15 bg-black/40 shadow-2xl shadow-black/80 motion-safe:animate-beat-up sm:size-48" style={beatDelay(90)}>
              {leadCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={leadCover} alt={lead.album.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono text-sm text-white/40">2026</div>
              )}
            </div>
            <div className="absolute right-0 top-1/2 -translate-y-1/2 motion-safe:animate-vinyl-peek" style={beatDelay(190)}>
              <SplatterVinyl
                swatches={palette.swatches}
                seed={data.user.username}
                centerCoverUrl={leadCover}
                spinning={spinning}
                className="size-40 sm:size-44"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-white/12 pt-4 motion-safe:animate-beat-up" style={beatDelay(260)}>
          <a
            href={lead.album.url}
            target="_blank"
            rel="noreferrer"
            className="block text-2xl font-extrabold leading-tight tracking-[-0.03em] text-[#F4EEE6] underline-offset-4 hover:underline"
          >
            {lead.album.name}
          </a>
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-white/70">
            <span className="font-semibold">{lead.album.artist}</span>
            <span className="font-mono text-xs text-amber tabular-nums">{formatPlays(lead.album.playcount, lang)}</span>
          </div>
          {lead.fullListens !== null ? (
            <p className="inline-flex rounded-full bg-amber/18 px-3 py-1 font-mono text-xs font-semibold text-amber tabular-nums">
              {s.pressing.fullListens(formatNumber(lead.fullListens, lang))}
            </p>
          ) : (
            <p className="text-xs text-white/55">{s.album.subtitle}</p>
          )}
        </div>
      </div>
    );
  }

  // ---------- CENA 7: CLÍMAX 2 — Quem Dominou a Agulha (Artista #1 + Discos + Top 5 Músicas) ----------
  if (slideId === "obsession") {
    const { obsessions, topArtists, topTracks } = data;
    const coverByName = new Map(topArtists.map((a) => [a.name, a.imageUrl]));
    const top5Pct = Math.round(obsessions.top5Share * 100);
    const leader = obsessions.discs[0];

    return (
      <div className={`flex flex-1 flex-col justify-between gap-3 ${enterClass}`}>
        <div className="space-y-1 motion-safe:animate-beat-up" style={beatDelay(0)}>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
            {withChapter(s.obsession.eyebrow, chapterNumber)}
          </p>
          {leader && obsessions.oneInEvery !== null ? (
            <h2 className="text-[1.6rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#F4EEE6] sm:text-[1.8rem]">
              {s.obsession.oneInEvery(obsessions.oneInEvery, leader.name)}
              <span className="text-amber">.</span>
            </h2>
          ) : (
            <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] text-[#F4EEE6]">
              {s.obsession.title}
            </h2>
          )}
        </div>

        {/* Discos proporcionais sem caixas: fileiras limpas separadas por fios */}
        <ol className="divide-y divide-white/10 border-y border-white/10">
          {obsessions.discs.map((disc, idx) => {
            const px = Math.round(26 + (disc.scale - 0.46) * 44);
            const img = coverByName.get(disc.name) ?? null;
            const sharePct = Math.max(1, Math.round(disc.share * 100));
            const artistUrl = topArtists.find((a) => a.name === disc.name)?.url;

            return (
              <li
                key={disc.rank}
                className="flex items-center gap-3 py-2 motion-safe:animate-beat-up"
                style={beatDelay(90 + idx * 55)}
              >
                <div className="flex w-13 shrink-0 items-center justify-center">
                  <div
                    className={`relative rounded-full border border-white/15 bg-vinyl shadow-md ${
                      idx === 0 && spinning ? "motion-safe:animate-spin-slow" : ""
                    }`}
                    style={{
                      width: px,
                      height: px,
                      background:
                        "repeating-radial-gradient(circle, var(--color-vinyl) 0 2px, var(--color-vinyl-groove) 2px 3.5px)",
                    }}
                  >
                    <div className="absolute inset-[24%] overflow-hidden rounded-full bg-amber">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbUrl(img)} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    {artistUrl ? (
                      <a
                        href={artistUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`truncate font-extrabold text-[#F4EEE6] underline-offset-4 hover:underline ${
                          idx === 0 ? "text-base" : "text-sm"
                        }`}
                      >
                        <span className="mr-1.5 font-mono text-xs text-amber">{disc.rank}.</span>
                        {disc.name}
                      </a>
                    ) : (
                      <span className={`truncate font-extrabold text-[#F4EEE6] ${idx === 0 ? "text-base" : "text-sm"}`}>
                        <span className="mr-1.5 font-mono text-xs text-amber">{disc.rank}.</span>
                        {disc.name}
                      </span>
                    )}
                    <span className="shrink-0 font-mono text-xs font-semibold text-amber tabular-nums">{sharePct}%</span>
                  </div>
                  <p className="font-mono text-[10px] text-white/50 tabular-nums">{formatPlays(disc.playcount, lang)}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Lado B: Top 5 músicas */}
        <div className="space-y-1.5 motion-safe:animate-beat-up" style={beatDelay(340)}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-amber">
              {s.obsession.topTracksLabel}
            </p>
            <span className="font-mono text-[10px] text-white/50 tabular-nums">{s.obsession.top5Share(top5Pct)}</span>
          </div>
          <ol className="space-y-1">
            {topTracks.slice(0, 5).map((tr) => (
              <li key={`${tr.rank}-${tr.name}`} className="flex items-baseline justify-between gap-2 text-xs">
                <a
                  href={tr.url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 truncate text-[#F4EEE6] underline-offset-4 hover:underline"
                >
                  <span className="mr-1.5 font-mono text-[10px] text-white/45">{tr.rank}.</span>
                  <span className="font-semibold">{tr.name}</span>
                  <span className="text-white/55"> · {tr.artist}</span>
                </a>
                <span className="shrink-0 font-mono text-[11px] text-white/50 tabular-nums">
                  {formatNumber(tr.playcount, lang)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  // ---------- CENA 8: FINAL — A Contracapa Oficial · Beatback 2026 ----------
  const topGenre = data.genres?.[0]?.name ?? null;
  const archName = s.dna.archetypes[data.equalizer.archetype].name;
  const leadCover = data.albumOfYear?.album.imageUrl ? thumbUrl(data.albumOfYear.album.imageUrl) : null;

  return (
    <div className={`flex flex-1 flex-col justify-between gap-3.5 ${enterClass}`}>
      <div className="flex items-center justify-between gap-3 motion-safe:animate-beat-up" style={beatDelay(0)}>
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
            {withChapter(s.backsleeve.eyebrow, chapterNumber)}
          </p>
          <h2 className="truncate text-[1.8rem] font-extrabold leading-tight tracking-[-0.035em] text-[#F4EEE6]">
            {s.backsleeve.title}
          </h2>
          <p className="font-mono text-xs text-white/60">@{data.user.username}</p>
        </div>
        <SplatterVinyl
          swatches={palette.swatches}
          seed={data.user.username}
          centerCoverUrl={leadCover}
          spinning={spinning}
          className="size-16"
        />
      </div>

      {/* Contracapa editorial: Lado A + Lado B em fio fino */}
      <div
        className="grid grid-cols-2 divide-x divide-white/12 border-y border-white/12 py-3.5 motion-safe:animate-beat-up"
        style={beatDelay(110)}
      >
        <div className="min-w-0 pr-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber">{s.backsleeve.sideA}</p>
          <ol className="mt-2 space-y-1.5">
            {data.topArtists.slice(0, 5).map((a) => (
              <li key={a.rank} className="truncate text-xs text-[#F4EEE6]">
                <span className="mr-1 font-mono text-[10px] text-white/45">{a.rank}.</span>
                <span className="font-bold">{a.name}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="min-w-0 pl-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber">{s.backsleeve.sideB}</p>
          <ol className="mt-2 space-y-1.5">
            {data.topTracks.slice(0, 5).map((tr) => (
              <li key={tr.rank} className="truncate text-xs text-[#F4EEE6]">
                <span className="mr-1 font-mono text-[10px] text-white/45">{tr.rank}.</span>
                <span className="font-bold">{tr.name}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Ficha técnica compacta */}
      <div
        className="grid grid-cols-2 gap-x-4 gap-y-2.5 font-mono text-xs tabular-nums motion-safe:animate-beat-up"
        style={beatDelay(200)}
      >
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-white/45">{s.backsleeve.specScrobbles}</span>
          <span className="font-bold text-[#F4EEE6]">{formatNumber(data.totals.plays, lang)}</span>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-white/45">{s.backsleeve.specLps}</span>
          <span className="font-bold text-[#F4EEE6]">{formatNumber(data.vinylStack.lps, lang)}</span>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-white/45">{s.backsleeve.specArchetype}</span>
          <span className="block truncate font-sans text-xs font-bold text-amber">{archName}</span>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-white/45">{s.backsleeve.specGenre}</span>
          <span className="block truncate font-sans text-xs font-bold text-[#F4EEE6]">{topGenre ?? "—"}</span>
        </div>
      </div>

      {/* Próximos passos / compartilhamento */}
      <div className="flex flex-col gap-2 pt-1 motion-safe:animate-beat-up" style={beatDelay(280)}>
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-amber px-4 py-2.5 text-sm font-extrabold text-amber-ink transition duration-200 ease-smooth hover:bg-amber-hover active:scale-[0.98]"
        >
          <span>{t.beatback.export.openStudio}</span>
          <span aria-hidden>↓</span>
        </button>
        <Link
          href={href(`/beatback/b2b?a=${encodeURIComponent(data.user.username)}`)}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-terra px-4 py-2 text-xs font-extrabold text-terra-ink transition duration-200 ease-smooth hover:bg-terra-hover active:scale-[0.98]"
        >
          <span>{t.beatback.nav.b2bCta}</span>
          <span aria-hidden>↗</span>
        </Link>
        <div className="grid grid-cols-3 gap-1.5">
          <Link
            href={href(`/u/${encodeURIComponent(data.user.username)}?tab=grade&period=${data.year}`)}
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-2 py-2 text-center text-[11px] font-semibold leading-tight text-[#F4EEE6] transition hover:border-amber/60 sm:px-2.5 sm:text-xs"
          >
            {t.beatback.nav.gridCta}
          </Link>
          <Link
            href={href(`/u/${encodeURIComponent(data.user.username)}`)}
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-2 py-2 text-center text-[11px] font-semibold leading-tight text-[#F4EEE6] transition hover:border-amber/60 sm:px-2.5 sm:text-xs"
          >
            {t.beatback.nav.profileCta}
          </Link>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-2 py-2 text-center text-[11px] font-semibold leading-tight text-[#F4EEE6] transition hover:border-amber/60 sm:px-2.5 sm:text-xs"
          >
            {t.beatback.nav.replay}
          </button>
        </div>
        <div className="flex items-center justify-between px-1 pt-0.5 font-mono text-[10px] text-white/45">
          <a href={data.user.url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-white">
            {t.beatback.nav.lastfmCredit} ↗
          </a>
          <Link href={href("/beatback")} className="underline underline-offset-4 hover:text-white">
            {t.beatback.nav.otherUser}
          </Link>
        </div>
      </div>
    </div>
  );
}
