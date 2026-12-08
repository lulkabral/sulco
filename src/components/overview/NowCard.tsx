"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useI18n } from "@/i18n/client";
import { thumbUrl } from "@/lib/grid/layout";
import type { RecentTrack, RecentTracksResponse } from "@/lib/lastfm/types";
import { findCover } from "@/lib/lookups";
import { formatPlayedAt } from "@/lib/recent-time";
import { pickVinylFinish, sampleCoverRgb } from "@/lib/vinyl-color";
import { MoreButton, OvCard, OvImage } from "./parts";

type State =
  | { status: "loading" }
  | { status: "hidden" }
  | { status: "ready"; tracks: RecentTrack[]; now: number };

/** Faixas que aparecem antes de "Ver as 10 últimas" (fora a do topo). */
const SHORT_LIST = 4;

/**
 * "Agora": a música tocando (ou a última) em destaque, com um vinil colorido saindo da capa,
 * e as últimas logo abaixo. Busca uma vez pela nossa rota (1 minuto de cache).
 * Se der erro (ex.: histórico privado), o cartão some.
 */
export function NowCard({
  username,
  onOpen,
  onOpenArtist,
}: {
  username: string;
  onOpen: (track: RecentTrack) => void;
  onOpenArtist: (name: string) => void;
}) {
  const { lang, t } = useI18n();
  const [state, setState] = useState<State>({ status: "loading" });
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/lastfm/recent?${new URLSearchParams({ user: username })}`, { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<RecentTracksResponse>) : null))
      .then((data) => {
        if (controller.signal.aborted) return;
        setState(data ? { status: "ready", tracks: data.tracks, now: Date.now() / 1000 } : { status: "hidden" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "hidden" });
      });
    return () => controller.abort();
  }, [username]);

  if (state.status === "hidden") return null;
  const tracks = state.status === "ready" ? state.tracks : [];
  const head = tracks[0];
  const when = (track: RecentTrack) =>
    track.nowPlaying || state.status !== "ready" ? t.overview.nowPlaying : formatPlayedAt(track.playedAt ?? state.now, state.now, lang);
  const rest = tracks.slice(1, expanded ? undefined : SHORT_LIST + 1);

  return (
    <OvCard
      id="ov-agora"
      title={t.overview.now}
      aside={head && !head.nowPlaying ? <span className="text-xs font-semibold text-ink-faint">{when(head)}</span> : null}
    >
      {state.status === "loading" ? (
        <p className="py-2 text-sm text-soft" aria-busy>
          {t.overview.recentLoading}
        </p>
      ) : !head ? (
        <p className="py-2 text-sm text-soft">{t.overview.recentEmpty}</p>
      ) : (
        <>
          <div className="flex w-full items-center gap-4">
            <button type="button" onClick={() => onOpen(head)} aria-label={t.overview.open(head.name)} className="shrink-0">
              <Disc track={head} />
            </button>
            <span className="min-w-0 flex-1">
              {head.nowPlaying ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] text-terra-text uppercase">
                  <i aria-hidden className="block size-2 rounded-full bg-terra motion-safe:animate-pulse" />
                  {t.overview.nowPlaying}
                </span>
              ) : (
                <span className="text-xs font-bold tracking-[0.06em] text-soft uppercase">{t.overview.lastTrack}</span>
              )}
              <button
                type="button"
                onClick={() => onOpen(head)}
                className="mt-1 line-clamp-3 block text-left text-xl leading-tight font-extrabold tracking-tight text-ink hover:underline"
              >
                {head.name}
              </button>
              <ArtistLink name={head.artist} onOpen={onOpenArtist} className="text-sm" />
            </span>
          </div>
          <ol className="mt-3">
            {rest.map((track, i) => (
              <li
                key={`${track.playedAt ?? "agora"}-${i}`}
                className="flex min-h-13 w-full items-center gap-3 border-t border-rule py-2"
              >
                <button
                  type="button"
                  onClick={() => onOpen(track)}
                  aria-label={t.overview.open(track.name)}
                  className="shrink-0"
                >
                  <OvImage
                    image={track.imageUrl}
                    lookup={track.imageUrl ? undefined : { type: "track", artist: track.artist, name: track.name }}
                    name={track.name}
                    size={174}
                    className="block size-10 rounded-md text-sm"
                  />
                </button>
                <span className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onOpen(track)}
                    className="block max-w-full truncate text-left text-[15px] font-bold text-ink hover:underline"
                  >
                    {track.name}
                  </button>
                  <ArtistLink name={track.artist} onOpen={onOpenArtist} className="text-[13px]" />
                </span>
                <span className="shrink-0 text-xs text-ink-faint tabular-nums">{when(track)}</span>
              </li>
            ))}
          </ol>
          {!expanded && tracks.length > SHORT_LIST + 1 && (
            <MoreButton onClick={() => setExpanded(true)}>{t.overview.recentMore(tracks.length)}</MoreButton>
          )}
        </>
      )}
    </OvCard>
  );
}

/** Nome do artista que abre a ficha dele (sem sair do site). */
function ArtistLink({ name, onOpen, className }: { name: string; onOpen: (name: string) => void; className: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => onOpen(name)}
      aria-label={t.overview.sheet.openArtist(name)}
      className={`block max-w-full truncate text-left text-soft hover:text-ink hover:underline ${className}`}
    >
      {name}
    </button>
  );
}

/**
 * Capa com o vinil saindo pela direita. O vinil pega uma cor que contrasta com a capa
 * (as mesmas cores dos discos da página inicial) e gira quando a música está tocando.
 */
function Disc({ track }: { track: RecentTrack }) {
  const [cover, setCover] = useState<{ key: string; url: string | null } | null>(null);
  const [color, setColor] = useState<{ url: string; hex: string } | null>(null);
  const key = `${track.artist}\u0000${track.name}`;
  const url = track.imageUrl ?? (cover?.key === key ? cover.url : null);

  useEffect(() => {
    if (track.imageUrl) return;
    let alive = true;
    findCover({ type: "track", artist: track.artist, name: track.name }, "high").then(
      (u) => alive && setCover({ key, url: u }),
    );
    return () => {
      alive = false;
    };
  }, [track.imageUrl, track.artist, track.name, key]);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const rgb = sampleCoverRgb(img);
      if (alive && rgb) setColor({ url, hex: pickVinylFinish(rgb, key).base });
    };
    img.src = thumbUrl(url);
    return () => {
      alive = false;
    };
  }, [url, key]);

  const vc = color?.url === url ? color.hex : undefined;
  return (
    <span aria-hidden className="relative block h-[72px] w-[104px] shrink-0">
      <span
        className={`ov-record absolute top-[3px] left-9 block size-[66px] ${track.nowPlaying ? "motion-safe:animate-[vinyl-spin_3s_linear_infinite]" : ""}`}
        style={vc ? ({ "--vc": vc } as CSSProperties) : undefined}
      />
      <span className="ov-shine absolute top-[3px] left-9 block size-[66px]" />
      <span className="relative z-10 block size-[72px] overflow-hidden rounded-md shadow-[3px_4px_10px_rgb(0_0_0/0.3)]">
        <OvImage image={url} name={track.name} size={300} className="size-full text-xl" />
      </span>
    </span>
  );
}
