"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { VinylLoader } from "@/components/VinylLoader";
import { useI18n } from "@/i18n/client";
import type { BeatbackCardId } from "@/lib/beatback/cards";
import {
  BeatbackLoadError,
  loadBeatback,
  type BeatbackData,
  type BeatbackProgress,
} from "@/lib/beatback/loader";
import { classifyColorMood, type YearPaletteProfile } from "@/lib/beatback/stats";
import { loadImage } from "@/lib/canvas/image";
import { thumbUrl } from "@/lib/grid/layout";
import type { ErrorCode } from "@/lib/lastfm/types";
import { hexAlpha } from "@/lib/recap/helpers";
import type { Rgb } from "@/lib/recap/palettes";
import { sampleCoverRgb } from "@/lib/vinyl-color";
import { BeatbackCardExporter } from "./BeatbackCardExporter";
import { activeSlidesFor, BeatbackSlideView, SCENE_THEMES, type BeatbackSlideId } from "./BeatbackSlides";
import { BeatbackUsernameForm } from "./BeatbackUsernameForm";
import { SplatterVinyl } from "./SplatterVinyl";
import { usePreviewAudio } from "./usePreviewAudio";

const DEFAULT_PALETTE: YearPaletteProfile = {
  mood: "nocturnal",
  swatches: ["#E8A13A", "#B83E16", "#3D84FF"],
};

/** Duração confortável de cada capítulo no auto-avanço (a cena final nunca avança sozinha). */
const SLIDE_DURATION_MS = 8500;
/** Segurar o dedo por mais de 180 ms pausa a história sem disparar troca de slide ao soltar. */
const HOLD_THRESHOLD_MS = 180;

function cardForSlide(slideId: BeatbackSlideId | undefined): BeatbackCardId {
  if (slideId === "stack" || slideId === "quarters" || slideId === "dna") return slideId;
  if (slideId === "atmosphere" || slideId === "album") return "pressing";
  return "backsleeve";
}

type Props = {
  username: string;
};

/**
 * Experiência cinematográfica do Beatback 2026:
 * - Arco narrativo de 8 cenas com troca suave de clima cromático (700 ms)
 * - Áudio real de 30 s com crossfade DJ de dois pratos
 * - Barrinha de progresso viva com auto-avanço, pausa ao segurar o dedo e controle manual completo
 */
export function BeatbackExperience({ username }: Props) {
  const { t, href } = useI18n();
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<BeatbackProgress>({ step: "charts", pct: 8 });
  const [data, setData] = useState<BeatbackData | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [palette, setPalette] = useState<YearPaletteProfile>(DEFAULT_PALETTE);
  const [started, setStarted] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [slideProgress, setSlideProgress] = useState(0);
  const [exportCard, setExportCard] = useState<BeatbackCardId | null>(null);

  // Carrega todos os dados do Beatback no navegador (respeitando teto de 3–4 chamadas simultâneas).
  useEffect(() => {
    const controller = new AbortController();
    loadBeatback(username, setProgress, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setData(loaded);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const code: ErrorCode = err instanceof BeatbackLoadError ? err.code : "LASTFM_DOWN";
        setError(code);
        setData(null);
      });

    return () => controller.abort();
  }, [username, attempt]);

  // Extrai em segundo plano as cores reais das Top 9 capas para pintar o Vinil Splatter único do usuário.
  useEffect(() => {
    if (!data || data.empty) return;
    let alive = true;
    const urls = data.topAlbums
      .slice(0, 9)
      .map((a) => a.imageUrl)
      .filter((u): u is string => Boolean(u));

    if (urls.length === 0) return;

    Promise.all(urls.map((url) => loadImage(thumbUrl(url), 8000))).then((imgs) => {
      if (!alive) return;
      const rgbs = imgs
        .map((img) => (img ? sampleCoverRgb(img) : null))
        .filter((c): c is Rgb => c !== null);
      if (rgbs.length > 0) {
        setPalette(classifyColorMood(rgbs));
      }
    });

    return () => {
      alive = false;
    };
  }, [data]);

  const slides = useMemo(() => (data && !data.empty ? activeSlidesFor(data) : []), [data]);
  const totalSlides = slides.length;
  const safeIndex = Math.min(slideIndex, Math.max(0, totalSlides - 1));
  const currentSlideId = slides[safeIndex];
  const isLastSlide = totalSlides > 0 && safeIndex === totalSlides - 1;

  const previews = useMemo(() => data?.previews ?? [], [data]);
  const audio = usePreviewAudio(previews, safeIndex, started && Boolean(data) && !data?.empty);

  const elapsedRef = useRef(0);

  const jumpTo = useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, totalSlides - 1), target));
      setDirection(clamped < safeIndex ? "prev" : "next");
      elapsedRef.current = 0;
      setSlideProgress(0);
      setSlideIndex(clamped);
    },
    [safeIndex, totalSlides],
  );

  const goPrev = useCallback(() => {
    if (safeIndex === 0) return;
    jumpTo(safeIndex - 1);
  }, [safeIndex, jumpTo]);

  const goNext = useCallback(() => {
    if (safeIndex >= totalSlides - 1) return;
    jumpTo(safeIndex + 1);
  }, [safeIndex, totalSlides, jumpTo]);

  const replay = useCallback(() => {
    setDirection("prev");
    elapsedRef.current = 0;
    setSlideProgress(0);
    setPaused(false);
    setSlideIndex(0);
  }, []);

  const retry = useCallback(() => {
    setData(null);
    setError(null);
    setStarted(false);
    setSlideIndex(0);
    setSlideProgress(0);
    elapsedRef.current = 0;
    setPaused(false);
    setExportCard(null);
    setProgress({ step: "charts", pct: 8 });
    setAttempt((n) => n + 1);
  }, []);

  // Auto-avanço suave estilo Stories: preenche a barrinha do topo em 60 fps e pausa ao segurar ou clicar em Pausa.
  const autoRunning = started && !exportCard && !paused && !holding && !isLastSlide && totalSlides > 0;
  useEffect(() => {
    if (!autoRunning) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(120, now - last);
      last = now;
      elapsedRef.current += dt;
      const pct = Math.min(1, elapsedRef.current / SLIDE_DURATION_MS);
      setSlideProgress(pct);
      if (pct >= 1) {
        elapsedRef.current = 0;
        setSlideProgress(0);
        setDirection("next");
        setSlideIndex((i) => Math.min(totalSlides - 1, i + 1));
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRunning, safeIndex, totalSlides]);

  // Atalhos de teclado: setas navegam, Espaço pausa/retoma, M liga/desliga áudio.
  useEffect(() => {
    if (!started || exportCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "m" || e.key === "M") audio.toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, exportCard, goNext, goPrev, audio]);

  // Press-and-hold para pausar (estilo Instagram Stories) sem brigar com cliques ou links.
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasHoldRef = useRef(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  function startHold(e: React.PointerEvent<HTMLElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input")) return;
    wasHoldRef.current = false;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      wasHoldRef.current = true;
      setHolding(true);
    }, HOLD_THRESHOLD_MS);
  }

  function endHold() {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holding) setHolding(false);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLElement>) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLElement>) {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 42) return;
    wasHoldRef.current = true; // evita disparar clique lateral depois de um arraste
    if (dx < 0) goNext();
    else goPrev();
  }

  function handleStageClick(e: React.MouseEvent<HTMLElement>) {
    if (wasHoldRef.current) {
      wasHoldRef.current = false;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.28) goPrev();
    else if (relX > 0.72) goNext();
  }

  // ---------- Estado: Erro ----------
  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-8">
        <ErrorState code={error} username={username} onRetry={retry} />
      </div>
    );
  }

  // ---------- Estado: Carregando ----------
  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
        <VinylLoader size="lg" />
        <div className="w-full space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-terra-text">@{username} · 2026</p>
          <p className="text-base font-bold text-ink">{t.beatback.loading.steps[progress.step]}</p>
          <p className="text-xs text-soft">{t.beatback.loading.subtitle}</p>
          <div className="mx-auto mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-card-2">
            <div
              className="h-full rounded-full bg-terra transition-all duration-300 ease-smooth"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  // ---------- Estado: Sem scrobbles em 2026 ----------
  if (data.empty) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-8">
        <div className="flex flex-col gap-5 rounded-[28px] border border-line bg-card p-6 sm:p-8">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-terra-text">{t.beatback.empty.eyebrow}</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{t.beatback.empty.title(data.user.username)}</h1>
            <p className="text-sm leading-relaxed text-soft">{t.beatback.empty.body}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={href(`/u/${encodeURIComponent(data.user.username)}`)}
              className="rounded-full bg-cta px-5 py-2.5 text-sm font-bold text-cta-ink transition hover:bg-cta-hover"
            >
              {t.beatback.empty.openProfile}
            </Link>
          </div>
          <div className="border-t border-rule pt-4">
            <p className="mb-2 text-xs font-semibold text-soft">{t.beatback.empty.tryAnother}</p>
            <BeatbackUsernameForm />
          </div>
        </div>
      </div>
    );
  }

  // ---------- Estado: Convite de 1 toque (desbloqueia Web Audio API + crossfade no celular) ----------
  if (!started) {
    const firstPreview = previews[0] ?? null;
    const leadCover = data.albumOfYear?.album.imageUrl ? thumbUrl(data.albumOfYear.album.imageUrl) : null;
    const wash = palette.swatches[0] ? hexAlpha(palette.swatches[0], 0.18) : "rgba(232,161,58,0.16)";

    return (
      <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center py-2 sm:py-6">
        <div
          className="flex flex-col items-center gap-6 rounded-[30px] border border-stage-line bg-stage px-6 py-8 text-center text-stage-ink shadow-2xl shadow-black/45 motion-safe:animate-rise"
          style={{ backgroundImage: `radial-gradient(circle at 50% 34%, ${wash} 0%, transparent 68%)` }}
        >
          <div className="space-y-1.5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-amber">
              {t.beatback.gate.eyebrow}
            </p>
            <h1 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] text-stage-ink">
              {t.beatback.gate.title(data.user.username)}
            </h1>
          </div>

          <SplatterVinyl
            swatches={palette.swatches}
            seed={data.user.username}
            centerCoverUrl={leadCover}
            spinning
            className="size-48"
          />

          <div className="space-y-2">
            <p className="text-sm leading-relaxed text-stage-soft">
              {firstPreview ? t.beatback.gate.readyWithAudio : t.beatback.gate.readySilent}
            </p>
            {firstPreview && (
              <p className="font-mono text-[11px] text-amber">
                ♪ {t.beatback.gate.nowSpinning(firstPreview.title, firstPreview.artist)}
              </p>
            )}
          </div>

          <div className="flex w-full flex-col gap-2.5">
            {firstPreview ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    audio.unlockAndPlay();
                    setStarted(true);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber px-6 py-3.5 text-sm font-extrabold text-amber-ink transition duration-200 ease-smooth hover:bg-amber-hover active:scale-[0.98]"
                >
                  <span>{t.beatback.gate.playCta}</span>
                  <span aria-hidden>▶</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.startSilent();
                    setStarted(true);
                  }}
                  className="rounded-full py-2 text-xs font-semibold text-stage-soft underline underline-offset-4 transition hover:text-stage-ink"
                >
                  {t.beatback.gate.silentCta}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  audio.startSilent();
                  setStarted(true);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber px-6 py-3.5 text-sm font-extrabold text-amber-ink transition duration-200 ease-smooth hover:bg-amber-hover active:scale-[0.98]"
              >
                <span>{t.beatback.gate.openCta}</span>
                <span aria-hidden>▶</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Estado: Estúdio de cartões 1620 x 2880 ----------
  if (exportCard) {
    return (
      <BeatbackCardExporter
        data={data}
        palette={palette}
        initialCard={exportCard}
        onBack={() => setExportCard(null)}
      />
    );
  }

  // ---------- Estado: Player cinematográfico com troca suave de cor e auto-avanço ----------
  const theme = currentSlideId ? SCENE_THEMES[currentSlideId] : SCENE_THEMES.atmosphere;
  const isLight = theme.light;
  const coverWash =
    theme.useCoverWash && palette.swatches[0]
      ? `radial-gradient(circle at 50% 42%, ${hexAlpha(palette.swatches[0], 0.19)} 0%, transparent 70%)`
      : undefined;

  const trackBg = isLight ? "bg-[#191512]/15" : "bg-white/20";
  const trackFill = isLight ? "bg-[#B83E16]" : currentSlideId === "stack" ? "bg-[#FFF9F2]" : "bg-amber";
  const metaInk = isLight ? "text-[#191512]/75" : "text-white/75";
  const faintInk = isLight ? "text-[#191512]/50" : "text-white/50";
  const controlShell = isLight
    ? "border-[#191512]/18 bg-[#191512]/6 text-[#191512] hover:border-[#191512]/40"
    : "border-white/18 bg-black/25 text-[#F4EEE6] hover:border-white/40";
  const primaryNextBtn = isLight
    ? "bg-[#191512] text-[#F4EEE3] hover:bg-[#2F2822]"
    : currentSlideId === "stack"
      ? "bg-[#191512] text-[#FFF9F2] hover:bg-[#2F2822]"
      : "bg-amber text-amber-ink hover:bg-amber-hover";

  return (
    <div className="mx-auto flex w-full max-w-[540px] flex-1 items-center justify-center gap-3 py-1 sm:py-4">
      {/* Seta esquerda no desktop */}
      <button
        type="button"
        onClick={goPrev}
        disabled={safeIndex === 0}
        aria-label={t.beatback.nav.prev}
        className="hidden size-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink transition hover:border-line-strong disabled:opacity-30 sm:inline-flex"
      >
        ←
      </button>

      {/* Palco 9:16 com transição suave de fundo (700 ms) entre cenas */}
      <section
        aria-label={t.beatback.meta.userTitle(data.user.username)}
        onClick={handleStageClick}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerCancel={endHold}
        onPointerLeave={endHold}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex min-h-[615px] w-full max-w-[430px] select-none flex-col justify-between gap-4 overflow-hidden rounded-[28px] border p-4 shadow-2xl shadow-black/45 transition-[background-color,border-color,color] duration-700 ease-smooth sm:min-h-[680px] sm:p-5"
        style={{
          backgroundColor: theme.bg,
          borderColor: theme.border,
          backgroundImage: coverWash,
        }}
      >
        {/* Topo: barrinhas vivas com preenchimento contínuo + identificação + pausa + áudio */}
        <div className="space-y-2.5">
          <div className="flex gap-1.5" role="tablist" aria-label={t.beatback.meta.title}>
            {slides.map((id, idx) => {
              const fillPct =
                idx < safeIndex ? 100 : idx === safeIndex ? (isLastSlide ? 100 : Math.round(slideProgress * 1000) / 10) : 0;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={t.beatback.nav.jumpTo(idx + 1)}
                  onClick={() => jumpTo(idx)}
                  className="group flex flex-1 py-1 focus-visible:outline-offset-2"
                >
                  <span className={`relative block h-1 w-full overflow-hidden rounded-full ${trackBg}`}>
                    <span
                      className={`absolute inset-y-0 left-0 rounded-full ${trackFill}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className={`truncate font-mono text-xs font-semibold ${metaInk}`}>@{data.user.username}</span>
              <span className={`shrink-0 font-mono text-[11px] tabular-nums ${faintInk}`}>
                {t.beatback.nav.slideOf(safeIndex + 1, totalSlides)}
              </span>
            </div>

            <div className="flex max-w-[64%] shrink-0 items-center gap-1.5">
              {/* Pausar / Retomar auto-avanço (oculto só na cena final que já fica parada) */}
              {!isLastSlide && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? t.beatback.nav.resume : t.beatback.nav.pause}
                  className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition ${controlShell}`}
                >
                  <span aria-hidden>{paused || holding ? "▶" : "❚❚"}</span>
                </button>
              )}

              {/* Pill de áudio real 30 s + ondinha viva + mudo + crédito Deezer */}
              {audio.activePreview && (
                <div className={`flex min-w-0 items-center gap-1.5 rounded-full border py-1 pl-2 pr-1.5 transition ${controlShell}`}>
                  <button
                    type="button"
                    onClick={audio.toggleMute}
                    aria-label={audio.muted ? t.beatback.audio.unmute : t.beatback.audio.mute}
                    className="flex min-w-0 items-center gap-1.5 text-left"
                  >
                    {audio.playing ? (
                      <span aria-hidden className="inline-flex h-3 items-end gap-[2px] px-0.5">
                        <span className="h-full w-[2px] origin-bottom rounded-full bg-amber motion-safe:animate-eq-wave" />
                        <span
                          className="h-full w-[2px] origin-bottom rounded-full bg-amber motion-safe:animate-eq-wave"
                          style={{ animationDelay: "180ms" }}
                        />
                        <span
                          className="h-full w-[2px] origin-bottom rounded-full bg-amber motion-safe:animate-eq-wave"
                          style={{ animationDelay: "360ms" }}
                        />
                      </span>
                    ) : (
                      <span aria-hidden className={`text-[10px] ${faintInk}`}>
                        ✕
                      </span>
                    )}
                    <span className="truncate font-mono text-[10px]">{audio.activePreview.title}</span>
                  </button>
                  {audio.activePreview.link && (
                    <a
                      href={audio.activePreview.link}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t.beatback.audio.creditAria(audio.activePreview.title, audio.activePreview.artist)}
                      className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[9px] uppercase transition ${
                        isLight
                          ? "border-[#191512]/20 text-[#594F45] hover:border-[#B83E16] hover:text-[#B83E16]"
                          : "border-white/15 text-white/60 hover:border-amber/70 hover:text-amber"
                      }`}
                    >
                      {t.beatback.audio.credit} ↗
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Conteúdo coreografado do capítulo atual */}
        {currentSlideId && (
          <BeatbackSlideView
            key={currentSlideId}
            slideId={currentSlideId}
            chapterNumber={safeIndex + 1}
            direction={direction}
            data={data}
            palette={palette}
            spinning={(audio.playing || !audio.hasAudio) && !paused && !holding}
            onReplay={replay}
            onOpenExport={() => setExportCard("backsleeve")}
          />
        )}

        {/* Rodapé de navegação adaptativo ao fundo da cena */}
        <div
          className={`flex items-center justify-between gap-2 border-t pt-3 ${
            isLight ? "border-[#191512]/15" : "border-white/12"
          }`}
        >
          <button
            type="button"
            onClick={goPrev}
            disabled={safeIndex === 0}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-30 ${controlShell}`}
          >
            <span aria-hidden>←</span>
            <span>{t.beatback.nav.prev}</span>
          </button>

          <button
            type="button"
            aria-label={t.beatback.export.openStudio}
            onClick={() => setExportCard(cardForSlide(currentSlideId))}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-wider transition ${controlShell}`}
          >
            <span aria-hidden>↓</span>
            <span>PNG</span>
          </button>

          <button
            type="button"
            onClick={isLastSlide ? () => setExportCard("backsleeve") : goNext}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${primaryNextBtn}`}
          >
            <span>{isLastSlide ? t.beatback.export.cards.backsleeve : t.beatback.nav.next}</span>
            <span aria-hidden>{isLastSlide ? "↓" : "→"}</span>
          </button>
        </div>
      </section>

      {/* Seta direita no desktop */}
      <button
        type="button"
        onClick={goNext}
        disabled={isLastSlide}
        aria-label={t.beatback.nav.next}
        className="hidden size-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink transition hover:border-line-strong disabled:opacity-30 sm:inline-flex"
      >
        →
      </button>
    </div>
  );
}
