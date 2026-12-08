"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { formatNumber } from "@/lib/format";
import type { AlbumProfile, AlbumTracks, StandingPeriod } from "@/lib/lastfm/types";
import { AllTime, PeriodChips, PeriodFallback, Skeleton, Timeline } from "./ArtistSheet";
import { OvImage, type OvItem } from "./parts";
import { profileUrl, useProfile } from "./profile-data";
import { Body, H4, Head, Kind, Title } from "./sheet-parts";

type Props = {
  username: string;
  name: string;
  artist: string;
  /** Capa do topo. */
  item: OvItem;
  /** Linha de cima: "Álbum · nº 3 ▲2". */
  kindLine: ReactNode;
  current: StandingPeriod | null;
  /** Período em que as faixas abrem (o escolhido nas favoritas do artista; senão, "Sempre"). */
  startPeriod: StandingPeriod;
  /** Números do período, ou null se não está no top do período. */
  periodBlock: ReactNode | null;
  onOpenArtist: (name: string) => void;
  onOpenTrack: (artist: string, name: string) => void;
};

/**
 * Ficha do álbum: plays desde sempre (com o tempo ouvindo e quantas faixas a pessoa já ouviu),
 * as faixas na ordem do disco com os plays de cada uma no período escolhido (Sempre, 12 meses...)
 * e a favorita desse período em destaque, "Ao longo do tempo" e o período aberto.
 * Tocar numa faixa abre a ficha dela.
 */
export function AlbumSheet({
  username,
  name,
  artist,
  item,
  kindLine,
  current,
  startPeriod,
  periodBlock,
  onOpenArtist,
  onOpenTrack,
}: Props) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  const profile = useProfile<AlbumProfile>(profileUrl("album-profile", { user: username, artist, album: name }));
  const data = profile.status === "ready" ? profile.data : null;
  const who = data?.artist ?? artist;

  const [period, setPeriod] = useState<StandingPeriod>(startPeriod);
  const byPeriod = useProfile<AlbumTracks>(
    period === "overall" ? null : profileUrl("album-tracks", { user: username, artist, album: name, period }),
  );

  // Cartão de cima: sempre desde sempre.
  const allTracks = data?.tracks ?? [];
  const allKnown = allTracks.filter((tr) => tr.plays !== null);
  const heard = allKnown.filter((tr) => (tr.plays ?? 0) > 0).length;
  const seconds = allTracks.reduce((n, tr) => n + (tr.plays ?? 0) * (tr.durationSec ?? 0), 0);
  const minutes = seconds > 0 ? Math.round(seconds / 60) : null;
  const extra = [
    minutes ? s.listenTimeAlbum(minutes) : null,
    allTracks.length > 1 && allKnown.length === allTracks.length ? s.heardOf(heard, allTracks.length) : null,
  ]
    .filter(Boolean)
    .join(" ");

  // Faixas e favorita: no período escolhido.
  const tracks = period === "overall" ? allTracks : byPeriod.status === "ready" ? byPeriod.data.tracks : null;
  const known = (tracks ?? []).filter((tr) => tr.plays !== null);
  const maxPlays = Math.max(0, ...known.map((tr) => tr.plays ?? 0));
  const favIndex = tracks && maxPlays > 0 ? tracks.findIndex((tr) => tr.plays === maxPlays) : -1;
  const fav = tracks && favIndex >= 0 ? tracks[favIndex] : null;
  const sumPlays = known.reduce((n, tr) => n + (tr.plays ?? 0), 0);
  const tracksLoading = period === "overall" ? profile.status === "loading" : byPeriod.status === "loading";

  return (
    <>
      <Head item={item.image || !data?.imageUrl ? item : { ...item, image: data.imageUrl, lookup: undefined }} />
      <Body>
        <Kind>{kindLine}</Kind>
        <Title>{data?.album ?? name}</Title>
        <p className="mt-1 text-[15px]">
          <button
            type="button"
            onClick={() => onOpenArtist(who)}
            aria-label={s.openArtist(who)}
            className="font-semibold text-ink hover:underline"
          >
            {who}
          </button>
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
          <AllTime stats={data} oneIn={s.oneInAlbum} extra={extra || null} />
        ) : null}

        {allTracks.length > 0 && (
          <>
            <H4 className="mt-5">{s.tracklist}</H4>
            <PeriodChips value={period} onChange={setPeriod} label={s.tracklistPeriod} />

            {tracksLoading || !tracks ? (
              byPeriod.status === "error" ? (
                <p className="mt-2 rounded-2xl bg-card-2 p-3 text-[15px] text-soft">{s.favoritesError}</p>
              ) : (
                <div aria-busy className="mt-2 grid gap-2">
                  <span className="sr-only">{s.historyLoading}</span>
                  <span className="block h-40 rounded-2xl bg-card-2 motion-safe:animate-pulse" />
                </div>
              )
            ) : (
              <>
                {fav ? (
                  <button
                    type="button"
                    onClick={() => onOpenTrack(who, fav.name)}
                    aria-label={t.overview.open(fav.name)}
                    className="mt-2 flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-linear-to-br from-terra/25 via-card-2 to-card-2 p-4 text-left transition-transform duration-200 ease-smooth hover:-translate-y-0.5"
                  >
                    <span className="relative shrink-0">
                      <OvImage
                        image={null}
                        lookup={{ type: "track", artist: who, name: fav.name }}
                        name={fav.name}
                        size={300}
                        className="block size-20 rounded-xl text-2xl shadow-[0_8px_20px_rgb(0_0_0/0.35)]"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="text-xs font-bold tracking-[0.06em] text-ink-faint uppercase">
                        {s.favoriteTrack} · {s.trackNumber(favIndex + 1)}
                      </span>
                      <strong className="mt-0.5 line-clamp-2 block text-xl leading-tight font-extrabold tracking-tight">
                        {fav.name}
                      </strong>
                      <span className="mt-1 block text-sm text-soft">
                        <b className="text-ink tabular-nums">{formatNumber(fav.plays ?? 0, lang)}</b> {s.plays}
                        {sumPlays > 0 && ` · ${s.shareOfAlbum(Math.round(((fav.plays ?? 0) / sumPlays) * 100))}`}
                      </span>
                    </span>
                  </button>
                ) : (
                  <p className="mt-2 rounded-2xl bg-card-2 p-3 text-[15px] text-soft">{s.tracklistEmpty}</p>
                )}
                <ol className="mt-3">
                  {tracks.map((tr, i) => {
                    const top = i === favIndex;
                    const plays = tr.plays ?? 0;
                    return (
                      <li key={`${period}-${tr.name}-${i}`}>
                        <button
                          type="button"
                          onClick={() => onOpenTrack(who, tr.name)}
                          aria-label={t.overview.open(tr.name)}
                          className={`flex w-full items-center gap-3 border-t border-rule py-2 text-left ${tr.plays === 0 ? "opacity-55" : ""}`}
                        >
                          <span className="w-5 shrink-0 text-right text-[13px] font-bold text-ink-faint tabular-nums">{i + 1}</span>
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-[15px] ${top ? "font-extrabold" : "font-semibold"}`}>{tr.name}</span>
                            <span aria-hidden className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-rule">
                              <span
                                className={`block h-full rounded-full ${top ? "bg-terra" : "bg-terra/35"}`}
                                style={{ width: `${maxPlays > 0 ? (plays / maxPlays) * 100 : 0}%` }}
                              />
                            </span>
                          </span>
                          <b className="w-9 shrink-0 text-right text-[15px] tabular-nums">
                            {tr.plays === null ? "—" : plays === 0 ? <span className="text-xs font-semibold text-ink-faint">0</span> : formatNumber(plays, lang)}
                          </b>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </>
        )}

        {data && <Timeline standings={data.standings} current={current} />}

        <H4 className="mt-5">{s.thisPeriod}</H4>
        {periodBlock ?? <PeriodFallback standings={data?.standings} current={current} />}
      </Body>
    </>
  );
}
