"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { PlayIcon } from "@/components/Icons";
import { VinylLoader } from "@/components/VinylLoader";
import { useI18n } from "@/i18n/client";
import type { BeatbackCardId } from "@/lib/beatback/cards";
import { storyScenesFor } from "@/lib/beatback/story-scenes";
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
import { BeatbackStory } from "./BeatbackStory";
import { BeatbackUsernameForm } from "./BeatbackUsernameForm";
import { SplatterVinyl } from "./SplatterVinyl";
import { usePreviewAudio } from "./usePreviewAudio";

const DEFAULT_PALETTE: YearPaletteProfile = {
  mood: "nocturnal",
  swatches: ["#E8A13A", "#B83E16", "#3D84FF"],
};

type Props = {
  username: string;
};

/**
 * Experiência do Beatback 2026: carrega os dados, mostra o convite de 1 toque (libera o áudio
 * no celular) e abre os Stories em tela cheia (BeatbackStory), com áudio real de 30 s e crossfade.
 * O estúdio de cartões (1620 x 2880) abre por cima e volta para a mesma cena.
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

  const scenes = useMemo(
    () =>
      data && !data.empty
        ? storyScenesFor({
            hasQuarters: data.quarters.quarters.some((q) => q.totalPlays > 0 && q.topArtist),
            hasDuel: Boolean(data.yearDuel),
            hasGenres: (data.genres?.length ?? 0) > 0,
            hasArtist: data.topArtists.length > 0,
            topArtistsCount: data.topArtists.length,
            hasAlbum: Boolean(data.albumOfYear),
            topTracksCount: data.topTracks.length,
          })
        : [],
    [data],
  );
  const safeIndex = Math.min(slideIndex, Math.max(0, scenes.length - 1));

  const previews = useMemo(() => data?.previews ?? [], [data]);
  const audio = usePreviewAudio(previews, safeIndex, started && Boolean(data) && !data?.empty);

  const retry = useCallback(() => {
    setData(null);
    setError(null);
    setStarted(false);
    setSlideIndex(0);
    setExportCard(null);
    setProgress({ step: "charts", pct: 8 });
    setAttempt((n) => n + 1);
  }, []);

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
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terra-text">@{username} · 2026</p>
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
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terra-text">{t.beatback.empty.eyebrow}</p>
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber">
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
              <p className="text-[11px] font-medium text-amber">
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
                  <PlayIcon className="size-3" />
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
                <PlayIcon className="size-3" />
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

  // ---------- Estado: Stories em tela cheia ----------
  return (
    <BeatbackStory
      data={data}
      palette={palette}
      scenes={scenes}
      index={safeIndex}
      onIndex={setSlideIndex}
      audio={audio}
      onOpenExport={setExportCard}
    />
  );
}
