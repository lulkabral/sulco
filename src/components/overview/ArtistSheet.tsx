"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { INTL_LOCALE } from "@/i18n/config";
import { previousMonth } from "@/lib/artist-profile";
import { formatNumber } from "@/lib/format";
import {
  STANDING_PERIODS,
  type ArtistProfile,
  type ArtistStanding,
  type ProfileStandings,
  type StandingPeriod,
} from "@/lib/lastfm/types";
import { libraryOf } from "@/lib/library";
import type { RankChange } from "@/lib/rank-change";
import { useArtistFavorites, useArtistStandings } from "./library-data";
import { Meter, OvImage, Trend, type OvItem } from "./parts";
import { useProfile, type ProfileState } from "./profile-data";
import { Body, H4, Head, Kind, PartError, Title } from "./sheet-parts";

type Props = {
  username: string;
  name: string;
  /** Item do top do período (com a foto), ou null se o artista não tocou no período. */
  item: OvItem | null;
  change: RankChange | null | undefined;
  /** Período da tabela que é o que está aberto na página (fica destacado). */
  current: StandingPeriod | null;
  /** Números, dia a dia e primeira/última vez no período, ou null se não está no top do período. */
  periodBlock: ReactNode | null;
  onOpenArtist: (name: string) => void;
  onOpenTrack: (artist: string, name: string) => void;
  onOpenAlbum: (artist: string, name: string, image: string | null, period: StandingPeriod) => void;
};

/**
 * Ficha do artista: foto, gêneros, plays desde sempre e no mundo, a posição dele em cada
 * período ("Ao longo do tempo"), o período aberto, as músicas e álbuns favoritos (no período
 * ou desde sempre) e artistas parecidos, que abrem a própria ficha.
 */
export function ArtistSheet({
  username,
  name,
  item,
  change,
  current,
  periodBlock,
  onOpenArtist,
  onOpenTrack,
  onOpenAlbum,
}: Props) {
  const { t } = useI18n();
  const s = t.overview.sheet;
  // Os números do artista vêm numa chamada; a tabela e as favoritas saem das listas da pessoa,
  // que ficam guardadas na visita (a 1ª ficha busca, as seguintes já têm tudo).
  const profile = useProfile<ArtistProfile>(
    `/api/lastfm/artist-profile?${new URLSearchParams({ user: username, artist: name })}`,
    libraryOf(username).gate,
  );
  useEffect(() => libraryOf(username).warm(), [username]);
  const data = profile.status === "ready" ? profile.data : null;
  const standings = useArtistStandings(username, name, data);
  const head = item ?? { name, image: null, lookup: { type: "artist" as const, artist: name, name } };

  return (
    <>
      <Head item={head} round />
      <Body>
        <Kind>
          {s.artist}
          {item && (
            <>
              {" "}
              · {s.rank(item.rank)} <Trend change={change} className="ml-1" />
            </>
          )}
        </Kind>
        <Title>{data?.artist ?? name}</Title>
        {data && data.tags.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {data.tags.map((tag) => (
              <li key={tag} className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-soft">
                {tag}
              </li>
            ))}
          </ul>
        )}

        {/* Ordem pedida pelo dono: o número de sempre, as favoritas (músicas e depois álbuns),
            as estatísticas (ao longo do tempo e o período) e, por último, os parecidos. */}
        {profile.status === "loading" ? (
          <Skeleton label={s.historyLoading} />
        ) : data ? (
          <AllTime stats={data} oneIn={s.oneIn} />
        ) : profile.status === "error" ? (
          <PartError onRetry={profile.retry} className="mt-4" />
        ) : null}

        {data && (
          <Favorites
            username={username}
            asked={name}
            profile={data}
            onOpenTrack={onOpenTrack}
            onOpenAlbum={onOpenAlbum}
          />
        )}

        {data && <TimelinePart part={standings} current={current} />}

        <H4 className="mt-5">{s.thisPeriod}</H4>
        {periodBlock ?? (data || profile.status === "loading" ? <PeriodFallback part={standings} current={current} /> : null)}

        {data && data.similar.length > 0 && (
          <>
            <H4 className="mt-5">{s.similar}</H4>
            <ul className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 pb-1">
              {data.similar.map((other) => (
                <li key={other} className="w-[4.5rem] shrink-0 snap-start">
                  <button
                    type="button"
                    onClick={() => onOpenArtist(other)}
                    aria-label={s.openArtist(other)}
                    className="group block w-full text-center"
                  >
                    <OvImage
                      image={null}
                      lookup={{ type: "artist", artist: other, name: other }}
                      name={other}
                      size={174}
                      className="mx-auto size-16 rounded-full text-xl ring-2 ring-transparent transition-shadow duration-200 group-hover:ring-terra-text"
                    />
                    <span className="mt-1.5 line-clamp-2 block text-xs leading-tight font-semibold">{other}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Body>
    </>
  );
}

/** Cartão grande: plays da pessoa desde sempre, ouvintes e plays no mundo (artista ou música). */
export function AllTime({
  stats: data,
  oneIn,
  extra,
}: {
  stats: { userPlays: number | null; listeners: number | null; globalPlays: number | null };
  /** Frase "1 em cada N plays deste artista/desta música no mundo". */
  oneIn: (n: string) => string;
  /** Linha a mais no pé do cartão (ex.: tempo ouvindo a música). */
  extra?: string | null;
}) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  const compact = (n: number) => new Intl.NumberFormat(INTL_LOCALE[lang], { notation: "compact", maximumFractionDigits: n >= 1e6 ? 1 : 0 }).format(n);
  const share = data.userPlays && data.globalPlays ? Math.round(data.globalPlays / data.userPlays) : null;
  if (data.userPlays === null) return null;
  return (
    <div className="mt-4 overflow-hidden rounded-3xl bg-linear-to-br from-terra/30 via-card-2 to-card-2 p-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {data.userPlays > 0 ? (
            <>
              <b className="block text-5xl leading-none font-extrabold tracking-tight tabular-nums">
                {formatNumber(data.userPlays, lang)}
              </b>
              <span className="mt-1 block text-sm text-soft">{s.allTime}</span>
            </>
          ) : (
            <b className="block text-xl leading-tight font-extrabold">{s.neverHeard}</b>
          )}
        </div>
        {(data.listeners || data.globalPlays) && (
          <p className="shrink-0 text-right text-[13px] leading-snug text-soft">
            {data.listeners && <span className="block">{s.listeners(compact(data.listeners))}</span>}
            {data.globalPlays && <span className="block">{s.worldPlays(compact(data.globalPlays))}</span>}
          </p>
        )}
      </div>
      {((share !== null && share > 1) || extra) && (
        <p className="mt-3 border-t border-rule pt-2.5 text-[13px] text-soft">
          {extra && <span className="block font-semibold text-ink">{extra}</span>}
          {share !== null && share > 1 && <span className="block">{oneIn(formatNumber(share, lang))}</span>}
        </p>
      )}
    </div>
  );
}

/**
 * A tabela "Ao longo do tempo" de uma ficha que chega em partes: o título com um esqueleto
 * enquanto a parte "standings" não chega, e nada se ela falhar.
 */
export function TimelinePart({ part, current }: { part: ProfileState<ProfileStandings>; current: StandingPeriod | null }) {
  const { t } = useI18n();
  if (part.status === "ready") return <Timeline standings={part.data.standings} current={current} />;
  if (part.status === "error") {
    return (
      <>
        <H4 className="mt-5">{t.overview.sheet.timeline}</H4>
        <PartError onRetry={part.retry} className="" />
      </>
    );
  }
  return (
    <>
      <H4 className="mt-5">{t.overview.sheet.timeline}</H4>
      <div aria-busy className="grid gap-1">
        <span className="sr-only">{t.overview.sheet.historyLoading}</span>
        <span className="block h-44 rounded-2xl bg-card-2 motion-safe:animate-pulse" />
      </div>
    </>
  );
}

/** "Ao longo do tempo": plays e posição em 7 dias, 30 dias, mês anterior, 12 meses e sempre. */
export function Timeline({ standings, current }: { standings: ArtistStanding[]; current: StandingPeriod | null }) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  const label = useStandingLabel();
  const rows = STANDING_PERIODS.map((period) => standings.find((x) => x.period === period)).filter(
    (x): x is NonNullable<typeof x> => x !== undefined,
  );
  // Nunca ouviu (ou não dá para saber em nenhum): a tabela só teria traços.
  if (!rows.some((r) => (r.plays ?? 0) > 0)) return null;
  const max = Math.max(1, ...rows.map((r) => r.plays ?? 0));

  return (
    <>
      <H4 className="mt-5">{s.timeline}</H4>
      <ol className="grid gap-1">
        {rows.map((row) => {
          const on = row.period === current;
          return (
            <li
              key={row.period}
              className={`grid grid-cols-[5.25rem_1fr_auto] items-center gap-3 rounded-xl px-2.5 py-2 ${on ? "bg-card-2" : ""}`}
            >
              <span className={`text-[13px] font-semibold first-letter:uppercase ${on ? "text-ink" : "text-soft"}`}>
                {label(row.period)}
              </span>
              <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-rule">
                <span
                  className={`block h-full rounded-full ${on ? "bg-terra" : "bg-terra/35"}`}
                  style={{ width: `${((row.plays ?? 0) / max) * 100}%` }}
                />
              </span>
              <span className="flex min-w-[5.5rem] items-baseline justify-end gap-2 text-right tabular-nums">
                {row.plays === null ? (
                  <span className="text-[13px] text-ink-faint">—</span>
                ) : row.plays === 0 ? (
                  <span className="text-xs text-ink-faint">{s.notHeard}</span>
                ) : (
                  <>
                    {row.rank !== null && <span className="text-xs font-bold text-ink-faint">{s.rank(row.rank)}</span>}
                    <b className="text-[15px]">{formatNumber(row.plays, lang)}</b>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * "Neste período" quando o item não está no top que a página mostra: usa a linha do período
 * na tabela "Ao longo do tempo" (plays e posição). Sem a linha, diz só que está fora do top.
 */
export function PeriodFallback({
  part,
  current,
}: {
  part: ProfileState<ProfileStandings>;
  current: StandingPeriod | null;
}) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  if (part.status === "loading") return <span aria-hidden className="block h-16 rounded-2xl bg-card-2 motion-safe:animate-pulse" />;
  // Sem a tabela não dá para saber: nada de "fora do top" inventado.
  if (part.status === "error") return <PartError onRetry={part.retry} className="" />;
  const standings = part.status === "ready" ? part.data.standings : undefined;
  const row = current ? standings?.find((x) => x.period === current) : undefined;
  if (row && row.plays !== null && row.plays > 0) {
    return (
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-card-2 p-2.5">
          <b className="block text-xl leading-tight tabular-nums">{formatNumber(row.plays, lang)}</b>
          <span className="text-xs text-soft">{s.plays}</span>
        </div>
        {row.rank !== null && (
          <div className="rounded-2xl bg-card-2 p-2.5">
            <b className="block text-xl leading-tight tabular-nums">{s.rank(row.rank)}</b>
            <span className="text-xs text-soft">{s.position}</span>
          </div>
        )}
      </div>
    );
  }
  return (
    <p className="rounded-2xl bg-card-2 p-3 text-[15px]">{row && row.plays === 0 ? s.notInPeriod : s.notInTop}</p>
  );
}

/** Nome de cada linha de "Ao longo do tempo" (o mês anterior pelo nome: "Novembro"). */
export function useStandingLabel(): (p: StandingPeriod) => string {
  const { lang, t } = useI18n();
  const last = previousMonth(new Date());
  const monthName = new Intl.DateTimeFormat(INTL_LOCALE[lang], { month: "long" }).format(new Date(last.year, last.month, 1));
  return (p) => (p === "lastMonth" ? monthName.charAt(0).toUpperCase() + monthName.slice(1) : t.overview.sheet.standings[p]);
}

/**
 * Músicas e álbuns favoritos do artista, com a escolha do período (7 dias, 30 dias, mês
 * anterior, 12 meses ou sempre). Cada lista aparece com o que já foi achado e cresce no fim.
 * Tocar numa música ou num álbum abre a ficha dele.
 */
/** Escolha de período (Sempre, 12 meses, mês anterior, 30 dias, 7 dias) em pílulas que deslizam. */
export function PeriodChips({
  value,
  onChange,
  label: groupLabel,
}: {
  value: StandingPeriod;
  onChange: (period: StandingPeriod) => void;
  label: string;
}) {
  const label = useStandingLabel();
  return (
    <div role="group" aria-label={groupLabel} className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto scroll-px-5 px-5 pb-1">
      {[...STANDING_PERIODS].reverse().map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={value === p}
          onClick={(e) => {
            onChange(p);
            e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
          }}
          className={`min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition-colors duration-200 ease-smooth ${
            value === p ? "border-ink bg-ink text-card" : "border-line text-soft hover:border-ink-faint hover:text-ink"
          }`}
        >
          {label(p)}
        </button>
      ))}
    </div>
  );
}

function Favorites({
  username,
  asked,
  profile,
  onOpenTrack,
  onOpenAlbum,
}: {
  username: string;
  /** Nome com que a ficha foi aberta (o Last.fm pode ter corrigido em `profile.artist`). */
  asked: string;
  profile: ArtistProfile;
  onOpenTrack: (artist: string, name: string) => void;
  onOpenAlbum: (artist: string, name: string, image: string | null, period: StandingPeriod) => void;
}) {
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  const [period, setPeriod] = useState<StandingPeriod>("overall");
  const artist = profile.artist;
  const state = useArtistFavorites(username, asked, profile, period);
  const loading = state.status === "loading";
  const tracks = state.data?.tracks ?? [];
  const albums = state.data?.albums ?? [];
  const moreTracks = loading && state.data?.moreTracks !== false;
  const moreAlbums = loading && state.data?.moreAlbums !== false;
  const maxTrack = tracks[0]?.plays ?? 0;

  return (
    <>
      <H4 className="mt-5">{s.favorites}</H4>
      <PeriodChips value={period} onChange={setPeriod} label={s.favoritesPeriod} />

      {tracks.length === 0 && albums.length === 0 ? (
        loading ? (
          <div aria-busy className="mt-2 grid gap-2">
            <span className="sr-only">{s.historyLoading}</span>
            <span className="block h-40 rounded-2xl bg-card-2 motion-safe:animate-pulse" />
          </div>
        ) : state.status === "error" ? null : (
          <p className="mt-2 rounded-2xl bg-card-2 p-3 text-[15px] text-soft">{s.favoritesEmpty}</p>
        )
      ) : (
        <>
          {tracks.length === 0 && moreTracks && <MoreComing label={s.historyLoading} className="mt-4 h-40" />}
          {tracks.length > 0 && (
            <>
              <h5 className="mt-3 mb-1 text-xs font-bold tracking-[0.06em] text-ink-faint uppercase">{s.tracks}</h5>
              <ol>
                {tracks.map((track, i) => (
                  <li key={`${period}-${track.name}-${i}`}>
                    <button
                      type="button"
                      onClick={() => onOpenTrack(artist, track.name)}
                      aria-label={t.overview.open(track.name)}
                      className="flex w-full items-center gap-3 border-t border-rule py-2 text-left"
                    >
                      <span className="w-4 shrink-0 text-right text-[13px] font-bold text-ink-faint tabular-nums">{i + 1}</span>
                      <OvImage
                        image={null}
                        lookup={{ type: "track", artist, name: track.name }}
                        name={track.name}
                        size={174}
                        className="size-10 shrink-0 rounded-md text-sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-bold">{track.name}</span>
                        <Meter value={track.plays} max={maxTrack} />
                      </span>
                      <b className="shrink-0 text-[15px] tabular-nums">{formatNumber(track.plays, lang)}</b>
                    </button>
                  </li>
                ))}
              </ol>
              {moreTracks && <MoreComing label={s.historyLoading} className="h-10" />}
            </>
          )}
          {albums.length > 0 && (
            <>
              <h5 className="mt-4 text-xs font-bold tracking-[0.06em] text-ink-faint uppercase">{s.albums}</h5>
              <ul className="no-scrollbar -mx-5 mt-2 flex snap-x gap-3 overflow-x-auto scroll-px-5 px-5 pb-1">
                {albums.map((album) => (
                  <li key={`${period}-${album.name}`} className="w-28 shrink-0 snap-start">
                    <button
                      type="button"
                      onClick={() => onOpenAlbum(artist, album.name, album.imageUrl, period)}
                      aria-label={t.overview.open(album.name)}
                      className="group block w-full text-left"
                    >
                      <OvImage
                        image={album.imageUrl}
                        lookup={album.imageUrl ? undefined : { type: "album", artist, name: album.name }}
                        name={album.name}
                        size={300}
                        className="block size-28 rounded-xl text-3xl shadow-[0_6px_16px_rgb(0_0_0/0.3)] transition-transform duration-200 ease-smooth group-hover:-translate-y-0.5"
                      />
                      <span className="mt-1.5 line-clamp-2 block text-[13px] leading-tight font-bold">{album.name}</span>
                      <span className="text-xs text-soft tabular-nums">
                        {formatNumber(album.plays, lang)} {s.plays}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {albums.length === 0 && moreAlbums && <MoreComing label={s.historyLoading} className="mt-4 h-28" />}
        </>
      )}
      {state.status === "error" && <PartError onRetry={state.retry} />}
    </>
  );
}

/** Lugar do que ainda pode chegar no fim de uma lista. */
function MoreComing({ label, className }: { label: string; className: string }) {
  return (
    <div aria-busy className={className}>
      <span className="sr-only">{label}</span>
      <span className="block h-full rounded-2xl bg-card-2 motion-safe:animate-pulse" />
    </div>
  );
}

export function Skeleton({ label }: { label: string }) {
  return (
    <div aria-busy className="mt-4 grid gap-2">
      <span className="sr-only">{label}</span>
      <span className="block h-24 rounded-3xl bg-card-2 motion-safe:animate-pulse" />
      <span className="block h-36 rounded-2xl bg-card-2 opacity-70 motion-safe:animate-pulse" />
    </div>
  );
}
