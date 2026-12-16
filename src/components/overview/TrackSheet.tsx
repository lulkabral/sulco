"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { listenMinutes } from "@/lib/artist-profile";
import { formatNumber } from "@/lib/format";
import type { StandingPeriod, TrackProfile, TrackStandings } from "@/lib/lastfm/types";
import { AllTime, PeriodFallback, Skeleton, TimelinePart } from "./ArtistSheet";
import { Meter, OvImage, type OvItem } from "./parts";
import { profileUrl, useProfilePart } from "./profile-data";
import { Body, H4, Head, Kind, PartError, Title } from "./sheet-parts";

const TRACK_PARTS = ["profile", "standings"] as const;

type Props = {
  username: string;
  name: string;
  artist: string;
  /** Álbum já conhecido (das últimas tocadas), antes de a ficha chegar. */
  album: string | null;
  /** Imagem do topo (capa da música ou do álbum). */
  item: OvItem;
  /** Linha de cima: "Música · nº 3 ▲2". */
  kindLine: ReactNode;
  current: StandingPeriod | null;
  /** Números do período, ou null se não está no top do período. */
  periodBlock: ReactNode | null;
  onOpenArtist: (name: string) => void;
  onOpenTrack: (artist: string, name: string) => void;
};

/**
 * Ficha da música, na mesma ordem da do artista: plays desde sempre (com o tempo ouvindo),
 * outras músicas do mesmo artista, "Ao longo do tempo" e o período aberto.
 * O nome do artista abre a ficha dele; as outras músicas abrem a ficha delas.
 */
export function TrackSheet({
  username,
  name,
  artist,
  album,
  item,
  kindLine,
  current,
  periodBlock,
  onOpenArtist,
  onOpenTrack,
}: Props) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  // A ficha chega em partes: os números primeiro, a tabela e "Mais de" depois.
  const url = profileUrl("track-profile", { user: username, artist, track: name });
  const profile = useProfilePart<TrackProfile>(url, TRACK_PARTS, "profile");
  const standings = useProfilePart<TrackStandings>(url, TRACK_PARTS, "standings");
  const data = profile.status === "ready" ? profile.data : null;
  const albumName = data?.album ?? (album || null);
  const minutes = data ? listenMinutes(data.userPlays, data.durationSec) : null;
  const more = standings.status === "ready" ? standings.data.moreByArtist : [];

  return (
    <>
      <Head item={item} />
      <Body>
        <Kind>{kindLine}</Kind>
        <Title>{data?.track ?? name}</Title>
        <p className="mt-1 text-[15px] text-soft">
          <button
            type="button"
            onClick={() => onOpenArtist(data?.artist ?? artist)}
            aria-label={s.openArtist(data?.artist ?? artist)}
            className="font-semibold text-ink hover:underline"
          >
            {data?.artist ?? artist}
          </button>
          {albumName ? ` · ${albumName}` : ""}
        </p>
        {data && data.tags.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {data.tags.map((tag) => (
              <li key={tag} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-soft">
                {tag}
              </li>
            ))}
          </ul>
        )}

        {profile.status === "loading" ? (
          <Skeleton label={s.historyLoading} />
        ) : data ? (
          <AllTime stats={data} oneIn={s.oneInTrack} extra={minutes ? s.listenTime(minutes) : null} />
        ) : profile.status === "error" ? (
          <PartError onRetry={profile.retry} className="mt-4" />
        ) : null}

        {more.length > 0 && (
          <>
            <H4 className="mt-5">{s.moreBy(data?.artist ?? artist)}</H4>
            <ol>
              {more.map((other, i) => (
                <li key={other.name}>
                  <button
                    type="button"
                    onClick={() => onOpenTrack(data?.artist ?? artist, other.name)}
                    aria-label={t.overview.open(other.name)}
                    className="flex w-full items-center gap-3 border-t border-rule py-2 text-left"
                  >
                    <span className="w-4 shrink-0 text-right text-[13px] font-bold text-ink-faint tabular-nums">{i + 1}</span>
                    <OvImage
                      image={null}
                      lookup={{ type: "track", artist: data?.artist ?? artist, name: other.name }}
                      name={other.name}
                      size={174}
                      className="size-10 shrink-0 rounded-md text-sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-bold">{other.name}</span>
                      <Meter value={other.plays} max={Math.max(more[0].plays, data?.userPlays ?? 0)} />
                    </span>
                    <b className="shrink-0 text-[15px] tabular-nums">{formatNumber(other.plays, lang)}</b>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}

        {data && <TimelinePart part={standings} current={current} />}

        <H4 className="mt-5">{s.thisPeriod}</H4>
        {periodBlock ?? (data || profile.status === "loading" ? <PeriodFallback part={standings} current={current} /> : null)}
      </Body>
    </>
  );
}
