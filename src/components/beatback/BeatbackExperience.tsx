"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { VinylLoader } from "@/components/VinylLoader";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { BeatbackLoadError, loadBeatback, type BeatbackData, type BeatbackProgress } from "@/lib/beatback/loader";
import type { StoryData } from "@/lib/beatback/story-data";
import type { ErrorCode } from "@/lib/lastfm/types";
import { BeatbackUsernameForm } from "./BeatbackUsernameForm";
import { BeatbackPlayer } from "./player/BeatbackPlayer";
import { knownTracks, storyFromLoaded } from "./player/load-story";
import { buildStoryScenes } from "./scenes/build";
import { usePreviewAudio } from "./usePreviewAudio";

type Props = {
  username: string;
};

/** Sem cena de reserva: todas as cenas do roteiro já existem (a montagem nunca chama isto). */
const noPlaceholder = () => () => null;

/**
 * Beatback 2026 (versão aprovada v20): carrega os dados no navegador e abre os Stories em tela
 * cheia. A primeira cena é o convite: o "Tocar meu ano" destrava o som (prévias de 30 s com
 * crossfade conforme o "tocando agora" de cada tempo).
 */
export function BeatbackExperience({ username }: Props) {
  const { b, href } = useBeatbackI18n();
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<BeatbackProgress>({ step: "charts", pct: 8 });
  const [data, setData] = useState<BeatbackData | null>(null);
  const [story, setStory] = useState<StoryData | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);

  // Carrega todos os dados do Beatback no navegador (3 a 4 chamadas por vez, com cache).
  useEffect(() => {
    const controller = new AbortController();
    loadBeatback(username, setProgress, controller.signal)
      .then(async (loaded) => {
        if (controller.signal.aborted) return;
        const built = loaded.empty ? null : await storyFromLoaded(loaded);
        if (controller.signal.aborted) return;
        setData(loaded);
        setStory(built);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof BeatbackLoadError ? err.code : "LASTFM_DOWN");
        setData(null);
      });
    return () => controller.abort();
  }, [username, attempt]);

  const scenes = useMemo(() => (story ? buildStoryScenes(story, noPlaceholder) : []), [story]);
  const known = useMemo(() => (story ? knownTracks(story) : new Map()), [story]);
  const previews = useMemo(() => data?.previews ?? [], [data]);
  const audio = usePreviewAudio(previews, known);
  const { start: startPreview } = audio;
  const startAudio = useCallback(() => startPreview(null), [startPreview]);

  const retry = useCallback(() => {
    setData(null);
    setStory(null);
    setError(null);
    setProgress({ step: "charts", pct: 8 });
    setAttempt((n) => n + 1);
  }, []);

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-8">
        <ErrorState code={error} username={username} onRetry={retry} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
        <VinylLoader size="lg" />
        <div className="w-full space-y-2" role="status" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terra-text">@{username} · 2026</p>
          <p className="text-base font-bold text-ink">{b.loading.steps[progress.step]}</p>
          <p className="text-xs text-soft">{b.loading.subtitle}</p>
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

  if (data.empty || !story) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-8">
        <div className="flex flex-col gap-5 rounded-[28px] border border-line bg-card p-6 sm:p-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terra-text">{b.empty.eyebrow}</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{b.empty.title(data.user.username)}</h1>
            <p className="text-sm leading-relaxed text-soft">{b.empty.body}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={href(`/u/${encodeURIComponent(data.user.username)}`)}
              className="rounded-full bg-cta px-5 py-2.5 text-sm font-bold text-cta-ink transition hover:bg-cta-hover"
            >
              {b.empty.openProfile}
            </Link>
          </div>
          <div className="border-t border-rule pt-4">
            <p className="mb-2 text-xs font-semibold text-soft">{b.empty.tryAnother}</p>
            <BeatbackUsernameForm />
          </div>
        </div>
      </div>
    );
  }

  return (
    <BeatbackPlayer
      scenes={scenes}
      pressing={story.pressing}
      muted={audio.muted}
      onToggleSound={audio.toggleMute}
      onNowPlaying={audio.setTrack}
      onStartAudio={startAudio}
    />
  );
}
