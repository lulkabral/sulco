"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { BeatbackLoading } from "./BeatbackLoading";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { BeatbackLoadError, type BeatbackData, type BeatbackProgress } from "@/lib/beatback/loader";
import { clearBeatbackCache, readBeatbackCache, writeBeatbackCache } from "@/lib/beatback/session-cache";
import { loadBeatbackStream } from "@/lib/beatback/stream";
import type { StoryData } from "@/lib/beatback/story-data";
import type { ErrorCode } from "@/lib/lastfm/types";
import { BeatbackUsernameForm } from "./BeatbackUsernameForm";
import { BeatbackPlayer } from "./player/BeatbackPlayer";
import { knownTracks, storyFromLoaded } from "./player/load-story";
import { buildStoryScenes } from "./scenes/build";
import { nowPlayingText, usePreviewAudio } from "./usePreviewAudio";
import { openingTrack } from "@/lib/beatback/soundtrack";

type Props = {
  username: string;
};

/** Sem cena de reserva: todas as cenas do roteiro já existem (a montagem nunca chama isto). */
const noPlaceholder = () => () => null;

/** Esperas das tentativas automáticas quando o Last.fm pede calma (mais um sorteio de até 3 s). */
const AUTO_RETRY_WAITS_MS = [6000, 12000];

/**
 * Beatback 2026 (versão aprovada v20): carrega os dados via stream único (/api/lastfm/beatback)
 * com cache curto na sessão e abre os Stories em tela cheia. A primeira cena é o convite:
 * o "Tocar meu ano" destrava o som (prévias de 30 s com crossfade conforme o "tocando agora").
 */
export function BeatbackExperience({ username }: Props) {
  const { b, href } = useBeatbackI18n();
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<BeatbackProgress>({ step: "charts", pct: 8 });
  const [data, setData] = useState<BeatbackData | null>(null);
  const [story, setStory] = useState<StoryData | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  // Quando o Last.fm pede calma, tenta de novo sozinho (com a tela de carregamento) antes de mostrar o erro.
  const autoRetries = useRef(0);

  // Carrega os dados do Beatback em 1 única chamada streaming (ou direto do cache da sessão).
  useEffect(() => {
    const controller = new AbortController();
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const cached = attempt === 0 ? readBeatbackCache(username) : null;
    const source = cached
      ? Promise.resolve(cached)
      : loadBeatbackStream(username, setProgress, controller.signal).then((loaded) => {
          if (!controller.signal.aborted) writeBeatbackCache(username, loaded);
          return loaded;
        });

    source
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
        const code: ErrorCode = err instanceof BeatbackLoadError ? err.code : "LASTFM_DOWN";
        if (code === "RATE_LIMITED" && autoRetries.current < AUTO_RETRY_WAITS_MS.length) {
          const wait = AUTO_RETRY_WAITS_MS[autoRetries.current++];
          // O que já veio fica no cache do servidor: a nova tentativa só busca o que faltou.
          retryTimer = setTimeout(() => setAttempt((n) => n + 1), wait + Math.random() * 3000);
          return;
        }
        setError(code);
        setData(null);
      });
    return () => {
      controller.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [username, attempt]);

  const scenes = useMemo(() => (story ? buildStoryScenes(story, noPlaceholder) : []), [story]);
  const known = useMemo(() => (story ? knownTracks(story) : new Map()), [story]);
  const previews = useMemo(() => data?.previews ?? [], [data]);
  const audio = usePreviewAudio(previews, known);
  const { start: startPreview, prefetch } = audio;
  // A abertura toca o primeiro play do ano; as outras prévias da trilha são buscadas em lote.
  const opening = useMemo(() => {
    const t = story ? openingTrack(story.soundtrack) : null;
    return t ? nowPlayingText(t) : null;
  }, [story]);
  useEffect(() => {
    const texts = scenes.flatMap((s) => s.np ?? []).filter((t): t is string => Boolean(t));
    prefetch(opening ? [opening, ...texts] : texts);
  }, [scenes, opening, prefetch]);
  const startAudio = useCallback(() => startPreview(opening), [startPreview, opening]);

  const retry = useCallback(() => {
    autoRetries.current = 0;
    clearBeatbackCache(username);
    setData(null);
    setStory(null);
    setError(null);
    setProgress({ step: "charts", pct: 8 });
    setAttempt((n) => n + 1);
  }, [username]);

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-8">
        <ErrorState code={error} username={username} onRetry={retry} />
      </div>
    );
  }

  if (!data) {
    return <BeatbackLoading username={username} progress={progress} />;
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
      muted={audio.muted}
      onToggleSound={audio.toggleMute}
      onNowPlaying={audio.setTrack}
      onStartAudio={startAudio}
    />
  );
}
