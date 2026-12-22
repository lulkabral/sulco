"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CardShortcut } from "@/components/CardShortcut";
import { useResolvedRankChanges, type RankChangesInput } from "@/components/RankTrend";
import { useI18n } from "@/i18n/client";
import { INTL_LOCALE } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import type { Genre } from "@/lib/genres";
import { previousMonth } from "@/lib/artist-profile";
import type { RecentTrack, Scrobble, StandingPeriod } from "@/lib/lastfm/types";
import { loadScrobblesUpTo } from "@/lib/month-loader";
import { DEFAULT_UI_PERIOD } from "@/lib/periods";
import {
  buildHighlights,
  countByDay,
  countByHour,
  dayStarts,
  fitsDayByDay,
  onRepeat,
  OVERVIEW_MAX_PAGES,
  peakIndex,
  scrobblesOfDay,
  sharePct,
  type Highlight,
} from "@/lib/overview";
import type { RankChange } from "@/lib/rank-change";
import { userPageHref, type Tab } from "@/lib/tabs";
import type { TopsCardKind } from "@/lib/tops-card/prefs";
import { DetailSheet, type Opened } from "./DetailSheet";
import { NowCard } from "./NowCard";
import { Meter, MoreButton, OvCard, OvImage, SEC, Trend, type OvItem } from "./parts";

export type OverviewProps = {
  username: string;
  /** Período no endereço (para os links das outras abas), ou undefined se for o padrão. */
  period?: string;
  /** Período do Tops ("1month", "2026-10"...), para os atalhos "Criar card". */
  cardPeriod: string;
  periodLabel: string;
  range: { from: number; to: number };
  /** Scrobbles do período. */
  total: number;
  /** Quantos artistas, álbuns e músicas diferentes no período, se souber (vão no título de cada lista). */
  artistCount: number | null;
  albumCount: number | null;
  trackCount: number | null;
  artists: OvItem[];
  tracks: OvItem[];
  albums: OvItem[];
  changes: { artists: RankChangesInput; tracks: RankChangesInput; albums: RankChangesInput };
  genres: Promise<Genre[] | null>;
  /** Scrobbles já buscados (mês fechado e dias livres); sem eles, busca aqui se o período for curto. */
  scrobbles?: Scrobble[];
};

type Rhythm =
  | { status: "loading" }
  | { status: "long" }
  | { status: "tooMany" }
  | { status: "error" }
  | { status: "ready"; scrobbles: Scrobble[] };

const ARTIST_ROWS = 10;
const TRACK_ROWS = 10;
const GENRES_SHOWN = 6;
const GENRE_COLORS = ["var(--color-terra)", "#d9a441", "#7a8fd6", "#4fb39a", "#c46aa8", "var(--color-ink-faint)"];
/** Bolinha do título de Gêneros: as cores dos gêneros. */
const GENRE_DOT = `conic-gradient(${GENRE_COLORS.slice(0, 4).map((c, i) => `${c} ${i * 25}% ${(i + 1) * 25}%`).join(",")})`;
/** Cor de cada seção (bolinha do título, posições e barras). */
const TONE = { artists: "var(--color-terra-text)", albums: "var(--ui-sec-album)", tracks: "var(--ui-sec-track)" } as const;
/** Nº 2 em diante embaixo da prateleira: 9 no celular (3 × 3); no computador, 8 (2 fileiras de 4). */
const ALBUM_REST = 9;

/**
 * Aba "Visão geral": as estatísticas do período, para a pessoa ver tudo aqui mesmo.
 * Agora (últimas músicas), Em números (dia a dia e hora favorita), Destaques, Artistas,
 * Álbuns, Músicas, Gêneros e atalhos para criar as imagens. Tocar em qualquer item abre
 * uma ficha com os detalhes (DetailSheet), sem levar ao Last.fm.
 */
export function Overview(props: OverviewProps) {
  const { username, period, cardPeriod, periodLabel, range, total, artistCount, albumCount, trackCount, artists, tracks, albums } = props;
  const { lang, t } = useI18n();
  const counted = (n: number | null) => (n ? t.overview.distinct(formatNumber(n, lang)) : null);
  // Pilha de fichas: a de cima é a aberta. Abrir de fora da ficha começa a pilha; abrir de
  // dentro (ex.: um álbum na ficha do artista) empilha, e "Voltar" tira a de cima.
  const [stack, setStack] = useState<Opened[]>([]);
  const opened = stack.at(-1) ?? null;
  const setOpened = (next: Opened) => setStack([next]);
  const artistChanges = useResolvedRankChanges(props.changes.artists).changes;
  const trackChanges = useResolvedRankChanges(props.changes.tracks).changes;
  const albumChanges = useResolvedRankChanges(props.changes.albums).changes;

  // Dia a dia: usa os scrobbles recebidos ou busca (só até 31 dias e 25 páginas).
  const short = fitsDayByDay(range);
  const [fetched, setFetched] = useState<Rhythm>({ status: "loading" });
  useEffect(() => {
    if (props.scrobbles || !short) return;
    const controller = new AbortController();
    loadScrobblesUpTo(username, range, OVERVIEW_MAX_PAGES, controller.signal, total)
      .then((list) => !controller.signal.aborted && setFetched(list ? { status: "ready", scrobbles: list } : { status: "tooMany" }))
      .catch(() => !controller.signal.aborted && setFetched({ status: "error" }));
    return () => controller.abort();
  }, [username, range.from, range.to, short, props.scrobbles]); // eslint-disable-line react-hooks/exhaustive-deps
  const rhythm: Rhythm = props.scrobbles
    ? { status: "ready", scrobbles: props.scrobbles }
    : !short
      ? { status: "long" }
      : fetched;
  const scrobbles = rhythm.status === "ready" ? rhythm.scrobbles : null;

  const starts = useMemo(() => (scrobbles ? dayStarts(range.from, range.to) : null), [scrobbles, range.from, range.to]);
  const daily = useMemo(() => (scrobbles && starts ? countByDay(scrobbles, starts) : null), [scrobbles, starts]);
  const repeat = useMemo(() => (scrobbles && starts ? onRepeat(scrobbles, starts) : null), [scrobbles, starts]);

  const highlights = buildHighlights({
    artists: artists.map((a) => ({ name: a.name, playcount: a.playcount })),
    tracks: tracks.map((tr) => ({ name: tr.name, artist: tr.artist, playcount: tr.playcount })),
    artistChanges,
    trackChanges,
    total,
    daily,
    repeat,
  });

  const cardHref = (kind: TopsCardKind) => `${userPageHref(username, "tops", cardPeriod, lang, kind)}#palco`;
  const dayLabel = (index: number) =>
    starts
      ? new Intl.DateTimeFormat(INTL_LOCALE[lang], { weekday: "short", day: "numeric", month: "short" }).format(
          new Date(starts[index] * 1000),
        )
      : "";

  const nowCard = (
    <NowCard
      username={username}
      onOpen={(track: RecentTrack) => setOpened({ kind: "recent", track })}
      onOpenArtist={(name) => setOpened({ kind: "artistName", name })}
    />
  );
  const numbersCard = (
    <NumbersCard
      label={periodLabel}
      total={total}
      artistCount={artistCount}
      range={range}
      rhythm={rhythm}
      scrobbles={scrobbles}
      starts={starts}
      daily={daily}
      dayLabel={dayLabel}
      onOpenDay={(index) => setOpened({ kind: "day", index })}
    />
  );
  const highlightsCard = highlights.length > 0 && (
    <HighlightsCard list={highlights} artists={artists} tracks={tracks} dayLabel={dayLabel} onOpen={setOpened} />
  );
  const artistsCard = artists.length > 0 && (
    <OvCard
      id="ov-artistas"
      title={t.lists.artists}
      tone={TONE.artists}
      count={counted(artistCount)}
      aside={<CardShortcut href={cardHref("artists")} listName={t.lists.artists} />}
    >
      <ArtistsBlock artists={artists} changes={artistChanges} total={total} onOpen={(index) => setOpened({ kind: "artist", index })} />
    </OvCard>
  );
  const albumsCard = albums.length > 0 && (
    <OvCard
      id="ov-albuns"
      title={t.lists.albums}
      tone={TONE.albums}
      count={counted(albumCount)}
      aside={<CardShortcut href={cardHref("albums")} listName={t.lists.albums} />}
    >
      <AlbumsBlock albums={albums} changes={albumChanges} onOpen={(index) => setOpened({ kind: "album", index })} />
    </OvCard>
  );
  const tracksCard = tracks.length > 0 && (
    <OvCard
      id="ov-musicas"
      title={t.lists.tracks}
      tone={TONE.tracks}
      count={counted(trackCount)}
      aside={<CardShortcut href={cardHref("tracks")} listName={t.lists.tracks} />}
    >
      <TracksBlock tracks={tracks} changes={trackChanges} onOpen={(index) => setOpened({ kind: "track", index })} />
    </OvCard>
  );
  const genresCard = <GenresCard genres={props.genres} href={cardHref("genres")} />;
  const makeCard = (
    <OvCard id="ov-criar" title={t.overview.makeImage}>
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
        {(["recap", "grade", "tops"] as const satisfies readonly Tab[]).map((tab) => (
          <Link
            key={tab}
            href={userPageHref(username, tab, period, lang)}
            scroll={false}
            className="min-h-18 rounded-2xl bg-card-2 p-3 text-[13px] leading-snug text-soft transition-colors duration-200 ease-smooth hover:bg-line lg:min-h-0"
          >
            <b className="block text-[15px] text-ink">{t.profile.tabs[tab]}</b>
            {t.overview.make[tab]}
          </Link>
        ))}
      </div>
    </OvCard>
  );
  const sheet = (
    <DetailSheet
      opened={opened}
      depth={stack.length}
      onClose={() => setStack([])}
      onOpen={(next) => setStack((s) => [...s, next])}
      onBack={() => setStack((s) => s.slice(0, -1))}
      username={username}
      current={currentStanding(period)}
      artists={artists}
      tracks={tracks}
      albums={albums}
      total={total}
      scrobbles={scrobbles}
      starts={starts}
      changes={{ artists: artistChanges, tracks: trackChanges, albums: albumChanges }}
    />
  );

  // Uma montagem só, e o CSS decide a forma: assim a página já sai do servidor certa em qualquer
  // tela, sem trocar de desenho depois de aparecer.
  // - Computador (lg): faixas lidas de cima para baixo, cada uma fechada em si, em 12 colunas.
  // - Celular e telas estreitas: uma coluna; os `max-lg:order-*` põem Álbuns antes de Músicas.
  const half = artists.length > 1 && tracks.length > 0 ? "lg:col-span-6" : "lg:col-span-12";
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div className="min-w-0 empty:hidden lg:col-span-12">{nowCard}</div>
      {artists.length > 0 && (
        // Abertura do computador; no celular o nº 1 fica dentro do cartão Artistas.
        <div className="relative hidden min-h-[26rem] lg:col-span-7 lg:block">
          <ArtistHero artist={artists[0]} change={artistChanges?.[0]} total={total} big onOpen={() => setOpened({ kind: "artist", index: 0 })} />
        </div>
      )}
      <div className={`min-w-0 ${artists.length > 0 ? "lg:col-span-5" : "lg:col-span-12"} lg:[&>section]:h-full`}>{numbersCard}</div>
      {highlightsCard && <div className="min-w-0 lg:col-span-12">{highlightsCard}</div>}
      {artistsCard && (
        <div className={`min-w-0 ${artists.length > 1 ? half : "lg:hidden"} lg:[&>section]:h-full`}>{artistsCard}</div>
      )}
      {tracksCard && <div className={`min-w-0 max-lg:order-2 ${half} lg:[&>section]:h-full`}>{tracksCard}</div>}
      {albumsCard && <div className="min-w-0 max-lg:order-1 lg:col-span-12">{albumsCard}</div>}
      <div className="contents lg:col-span-12 lg:flex lg:gap-4">
        <div className="min-w-0 empty:hidden max-lg:order-3 lg:flex-[2]">{genresCard}</div>
        <div className="min-w-0 max-lg:order-4 lg:flex-1">{makeCard}</div>
      </div>
      {sheet}
    </div>
  );
}

/** Qual linha de "Ao longo do tempo" é o período aberto (o mês anterior conta como "lastMonth"). */
function currentStanding(period: string | undefined): StandingPeriod | null {
  const p = period ?? DEFAULT_UI_PERIOD;
  if (p === "7day" || p === "1month" || p === "12month" || p === "overall") return p;
  const last = previousMonth(new Date());
  return p === `${last.year}-${String(last.month + 1).padStart(2, "0")}` ? "lastMonth" : null;
}

function NumbersCard({
  label,
  total,
  artistCount,
  range,
  rhythm,
  scrobbles,
  starts,
  daily,
  dayLabel,
  onOpenDay,
}: {
  label: string;
  total: number;
  artistCount: number | null;
  range: { from: number; to: number };
  rhythm: Rhythm;
  scrobbles: Scrobble[] | null;
  starts: number[] | null;
  daily: number[] | null;
  dayLabel: (index: number) => string;
  onOpenDay: (index: number) => void;
}) {
  const { lang, t } = useI18n();
  const fmt = (n: number) => formatNumber(n, lang);
  const dayCount = Math.max(1, Math.round((range.to - range.from) / 86_400));
  const best = daily ? peakIndex(daily) : -1;
  const [picked, setPicked] = useState<number | null>(null);
  // Hora em que o cartão apareceu (para saber se o período vai até hoje).
  const [now] = useState(() => Date.now() / 1000);
  const selected = picked ?? best;
  const hours = useMemo(() => (scrobbles ? countByHour(scrobbles) : null), [scrobbles]);
  const topHour = hours ? peakIndex(hours) : -1;
  const maxDay = daily ? Math.max(1, ...daily) : 1;

  let tip = null;
  if (scrobbles && starts && selected >= 0) {
    const list = scrobblesOfDay(scrobbles, starts, selected);
    const counts = new Map<string, number>();
    for (const s of list) counts.set(s.artist, (counts.get(s.artist) ?? 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    tip = (
      <button
        type="button"
        onClick={() => list.length && onOpenDay(selected)}
        className="mt-2.5 min-h-11 w-full rounded-2xl bg-card-2 px-3 py-2.5 text-left text-sm text-soft"
      >
        <b className="text-ink first-letter:uppercase">{dayLabel(selected)}</b>:{" "}
        {list.length ? (
          <>
            {t.overview.dayCount(fmt(list.length))} {t.overview.mostPlayed} <b className="text-ink">{top[0]}</b> ({top[1]}).
          </>
        ) : (
          t.overview.silentDay
        )}
      </button>
    );
  }

  return (
    <OvCard id="ov-numeros" title={t.overview.inNumbers} aside={<span className="text-xs font-semibold text-ink-faint">{label}</span>}>
      <div className="grid grid-cols-3 gap-2">
        <Num value={fmt(total)} label={t.overview.scrobbles} />
        <Num value={artistCount !== null ? fmt(artistCount) : "—"} label={t.overview.artists} />
        <Num value={fmt(Math.round(total / dayCount))} label={t.overview.perDay} />
      </div>

      {daily && starts ? (
        <>
          <p className="mt-5 text-[13px] font-bold text-soft">{t.overview.dayByDay}</p>
          <div role="group" aria-label={t.overview.dayBarsLabel} className="mt-2 flex h-24 items-end gap-[3px]">
            {daily.map((n, i) => (
              <button
                key={i}
                type="button"
                aria-label={t.overview.dayBar(dayLabel(i), fmt(n))}
                aria-pressed={i === selected}
                onClick={() => setPicked(i)}
                className={`min-h-[3px] flex-1 rounded-t-[3px] rounded-b-[1px] bg-terra transition-opacity duration-150 hover:opacity-100 ${i === selected ? "opacity-100" : "opacity-55"}`}
                style={{ height: `${Math.max(3, (n / maxDay) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-ink-faint">
            <span className="first-letter:uppercase">{dayLabel(0)}</span>
            {/* Período que vai até agora termina em "hoje"; mês fechado, no último dia. */}
            <span className="first-letter:uppercase">
              {now - range.to < 86_400 ? t.overview.today : dayLabel(daily.length - 1)}
            </span>
          </div>
          {tip}
          {hours && topHour >= 0 && (
            <>
              <p className="mt-5 text-[13px] font-bold text-soft">
                {t.overview.favoriteHour} <span className="text-terra-text">{t.overview.hour(topHour)}</span>
              </p>
              <div aria-hidden className="mt-2 flex h-13 items-end gap-0.5">
                {hours.map((n, h) => (
                  <i
                    key={h}
                    className={`block flex-1 rounded-[2px] bg-terra ${h === topHour ? "opacity-100" : "opacity-35"}`}
                    style={{ height: `${Math.max(4, (n / Math.max(1, ...hours)) * 100)}%` }}
                  />
                ))}
              </div>
              <div aria-hidden className="mt-1.5 flex justify-between text-xs text-ink-faint">
                <span>{t.overview.hour(0)}</span>
                <span>{t.overview.hour(12)}</span>
                <span>{t.overview.hour(23)}</span>
              </div>
            </>
          )}
        </>
      ) : rhythm.status === "loading" && total > 0 && total <= OVERVIEW_MAX_PAGES * 200 ? (
        // Guarda o lugar do dia a dia e da hora favorita: o que vem embaixo não pula quando eles chegam.
        <div aria-busy className="mt-5 flex min-h-[21.25rem] flex-col gap-3">
          <p className="text-sm text-soft">{t.overview.rhythmLoading}</p>
          <span aria-hidden className="block h-28 rounded-2xl bg-card-2 motion-safe:animate-pulse" />
          <span aria-hidden className="block flex-1 rounded-2xl bg-card-2 opacity-60 motion-safe:animate-pulse" />
        </div>
      ) : (
        <p className="mt-4 text-sm text-soft">
          {rhythm.status === "loading"
            ? t.overview.rhythmLoading
            : rhythm.status === "tooMany"
              ? t.overview.rhythmTooMany
              : rhythm.status === "long"
                ? t.overview.rhythmLong
                : null}
        </p>
      )}
    </OvCard>
  );
}

function Num({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <b className="block truncate text-[clamp(1.5rem,7vw,2rem)] leading-none font-extrabold tracking-tight tabular-nums">{value}</b>
      <span className="text-[13px] text-soft">{label}</span>
    </div>
  );
}

function HighlightsCard({
  list,
  artists,
  tracks,
  dayLabel,
  onOpen,
}: {
  list: Highlight[];
  artists: OvItem[];
  tracks: OvItem[];
  dayLabel: (index: number) => string;
  onOpen: (o: Opened) => void;
}) {
  const { lang, t } = useI18n();
  const hl = t.overview.hl;
  const deck = useRef<HTMLDivElement>(null);
  const step = (dir: 1 | -1) => {
    const first = deck.current?.firstElementChild as HTMLElement | null;
    deck.current?.scrollBy({ left: dir * ((first?.offsetWidth ?? 240) + 10), behavior: "smooth" });
  };

  const cards = list.map((h) => {
    switch (h.kind) {
      case "share": {
        const a = artists[h.index];
        return { key: h.kind, k: hl.share, title: a.name, sub: hl.shareBody(h.pct), item: a, round: true, open: { kind: "artist", index: h.index } as Opened };
      }
      case "climb": {
        const tr = tracks[h.index];
        return { key: h.kind, k: hl.climb, title: tr.name, sub: hl.climbBody(h.delta, tr.artist), item: tr, open: { kind: "track", index: h.index } as Opened };
      }
      case "repeat": {
        const index = tracks.findIndex((tr) => tr.name === h.repeat.name && tr.artist === h.repeat.artist);
        return {
          key: h.kind,
          k: hl.repeat,
          title: h.repeat.name,
          sub: hl.repeatBody(h.repeat.count, dayLabel(h.repeat.day)),
          item: index >= 0 ? tracks[index] : { rank: 0, name: h.repeat.name, artist: h.repeat.artist, playcount: 0, image: null, lookup: { type: "track", artist: h.repeat.artist, name: h.repeat.name } } as OvItem,
          open: index >= 0 ? ({ kind: "track", index } as Opened) : ({ kind: "day", index: h.repeat.day } as Opened),
        };
      }
      case "bigDay":
        return { key: h.kind, k: hl.bigDay, title: hl.bigDayTitle(formatNumber(h.count, lang)), sub: dayLabel(h.day), item: null, open: { kind: "day", index: h.day } as Opened };
      case "debut": {
        const tr = tracks[h.index];
        return { key: h.kind, k: hl.debut, title: tr.name, sub: hl.debutBody(tr.rank, tr.artist), item: tr, open: { kind: "track", index: h.index } as Opened };
      }
      case "newArtists": {
        const a = artists[h.indices[0]];
        return {
          key: h.kind,
          k: hl.newArtists,
          title: hl.newArtistsTitle(h.indices.length),
          sub: h.indices.slice(0, 3).map((i) => artists[i].name).join(", "),
          item: a,
          round: true,
          open: { kind: "artist", index: h.indices[0] } as Opened,
        };
      }
    }
  });

  return (
    <OvCard
      id="ov-destaques"
      title={t.overview.highlights}
      aside={
        cards.length > 1 ? (
          <span className="flex gap-1.5 lg:hidden">
            <button type="button" onClick={() => step(-1)} aria-label={t.overview.prevHighlight} className="flex h-9 w-11 items-center justify-center rounded-full border border-line text-soft hover:text-ink">
              ←
            </button>
            <button type="button" onClick={() => step(1)} aria-label={t.overview.nextHighlight} className="flex h-9 w-11 items-center justify-center rounded-full border border-line text-soft hover:text-ink">
              →
            </button>
          </span>
        ) : null
      }
    >
      {/* Celular: cartões que deslizam. Computador: todos lado a lado (até 4 por fileira), sem setas. */}
      <div
        ref={deck}
        className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:mx-0 lg:grid lg:snap-none lg:overflow-visible lg:p-0"
        style={{ gridTemplateColumns: `repeat(${cards.length > 4 ? 3 : cards.length}, minmax(0, 1fr))` }}
      >
        {cards.map((c, i) => (
          <button
            key={c.key}
            type="button"
            onClick={() => onOpen(c.open)}
            className={`flex min-h-26 items-center gap-3 rounded-[20px] p-3.5 max-w-[19rem] flex-[0_0_80%] snap-start text-left lg:max-w-none lg:min-w-0 ${i === 0 ? "bg-terra text-terra-ink" : "bg-card-2 text-ink"}`}
          >
            {c.item ? (
              <OvImage
                image={c.item.image}
                lookup={c.item.lookup}
                name={c.item.name}
                size={174}
                className={`size-16 shrink-0 text-xl ${"round" in c && c.round ? "rounded-full" : "rounded-xl"}`}
              />
            ) : null}
            <span className="min-w-0">
              <span className={`block text-xs font-bold tracking-[0.05em] uppercase ${i === 0 ? "opacity-80" : "text-terra-text"}`}>{c.k}</span>
              <strong className="my-0.5 line-clamp-2 block text-[17px] leading-tight first-letter:uppercase">{c.title}</strong>
              <span className="block text-[13px] opacity-85 first-letter:uppercase">{c.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </OvCard>
  );
}

/** Rank e nome lado a lado, embaixo da foto ou da capa (nada por cima da imagem). */
function RankName({ rank, name, change, small = false }: { rank: number; name: string; change?: ReactNode; small?: boolean }) {
  return (
    <span className="mt-1.5 flex items-baseline gap-1.5">
      <span className={`shrink-0 font-extrabold tracking-tight tabular-nums ${small ? "text-[13px]" : "text-[15px]"}`} style={{ color: SEC }}>
        {rank}
      </span>
      <strong className={`min-w-0 flex-1 truncate leading-tight ${small ? "text-[13px]" : "text-[15px]"}`}>{name}</strong>
      {change}
    </span>
  );
}

function ArtistsBlock({
  artists,
  changes,
  total,
  onOpen,
}: {
  artists: OvItem[];
  changes: (RankChange | null)[] | null;
  total: number;
  onOpen: (index: number) => void;
}) {
  const { lang, t } = useI18n();
  const fmt = (n: number) => formatNumber(n, lang);
  const [expanded, setExpanded] = useState(false);
  const hero = artists[0];
  // Celular: o nº 1 grande, do 2 ao 5 em fotos e o resto em lista. Computador: o nº 1 está na
  // abertura da página, e a lista vai do nº 2 em diante.
  const rows = artists.slice(1, expanded ? undefined : ARTIST_ROWS);

  return (
    <>
      <div className="lg:hidden">
        <ArtistHero artist={hero} change={changes?.[0]} total={total} onOpen={() => onOpen(0)} />
      </div>

      {artists.length > 1 && (
        <div className="mt-3 grid grid-cols-2 gap-x-2.5 gap-y-3 lg:hidden">
          {artists.slice(1, 5).map((a, i) => {
            const change = changes?.[i + 1];
            return (
              <button key={a.name} type="button" onClick={() => onOpen(i + 1)} aria-label={t.overview.open(a.name)} className="block min-w-0 text-left">
                <span className="block aspect-square overflow-hidden rounded-[14px] bg-card-2">
                  <OvImage image={a.image} lookup={a.lookup} name={a.name} size={300} position="center 25%" className="size-full text-4xl" />
                </span>
                <RankName rank={a.rank} name={a.name} change={change?.status === "new" ? <Trend change={change} className="self-center" /> : null} />
                <span className="flex items-baseline gap-2 text-xs text-soft">
                  {t.overview.plays(fmt(a.playcount))}
                  {change?.status !== "new" && <Trend change={change} />}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {rows.length > 0 && (
        <ol className={`mt-3 lg:-mt-2 ${artists.length > 5 ? "" : "max-lg:hidden"}`}>
          {rows.map((a, i) => (
            <li key={a.name} className={`lg:[&:first-child>button]:border-t-0 ${i < 4 ? "max-lg:hidden" : ""}`}>
              <ItemRow item={a} index={i + 1} change={changes?.[i + 1]} max={artists[0].playcount} round onOpen={onOpen} />
            </li>
          ))}
        </ol>
      )}
      {!expanded && artists.length > ARTIST_ROWS && <MoreButton onClick={() => setExpanded(true)}>{t.overview.seeUpTo(artists.length)}</MoreButton>}
    </>
  );
}

/** Foto grande do artista nº 1, com o nome por cima no pé. `big`: abertura das faixas do computador. */
function ArtistHero({
  artist: hero,
  change,
  total,
  onOpen,
  big = false,
}: {
  artist: OvItem;
  change: RankChange | null | undefined;
  total: number;
  onOpen: () => void;
  big?: boolean;
}) {
  const { lang, t } = useI18n();
  const fmt = (n: number) => formatNumber(n, lang);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t.overview.open(hero.name)}
      className={`block w-full overflow-hidden bg-card-2 text-left ${big ? "absolute inset-0 rounded-[24px]" : "relative aspect-[16/11] max-h-[26rem] rounded-[18px]"}`}
    >
      <OvImage image={hero.image} lookup={hero.lookup} name={hero.name} size={600} position="center 22%" className="size-full text-6xl" />
      <span aria-hidden className="absolute inset-0 bg-linear-to-b from-transparent from-35% to-black/85" />
      <span className={`absolute text-[#f4eee6] ${big ? "inset-x-7 bottom-6" : "inset-x-4 bottom-3.5"}`}>
        <small className="flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] text-[#d8cfc4] uppercase">
          {t.overview.artistOfPeriod}
          <Trend change={change} />
        </small>
        <strong className={`block truncate font-extrabold tracking-tight ${big ? "my-2 text-[clamp(2.75rem,5vw,4.75rem)] leading-[0.95]" : "my-1 text-[clamp(1.75rem,8vw,2.5rem)] leading-none"}`}>
          {hero.name}
        </strong>
        <span className={`text-[#d8cfc4] ${big ? "text-base" : "text-sm"}`}>
          {t.overview.plays(fmt(hero.playcount))} · {t.overview.shareOfPeriod(sharePct(hero.playcount, total))}
        </span>
      </span>
    </button>
  );
}

function ItemRow({
  item,
  index,
  change,
  max,
  round = false,
  showArtist = false,
  onOpen,
}: {
  item: OvItem;
  index: number;
  change: RankChange | null | undefined;
  max: number;
  round?: boolean;
  showArtist?: boolean;
  onOpen: (index: number) => void;
}) {
  const { lang, t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      aria-label={t.overview.open(item.name)}
      className="flex min-h-13 w-full items-center gap-3 border-t border-rule py-2 text-left"
    >
      <span className="w-6 shrink-0 text-right text-[13px] font-extrabold tabular-nums" style={{ color: SEC }}>
        {item.rank}
      </span>
      <OvImage
        image={item.image}
        lookup={item.lookup}
        name={item.name}
        size={174}
        className={`size-10 shrink-0 text-sm ${round ? "rounded-full" : "rounded-md"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold">{item.name}</span>
        {showArtist && <span className="block truncate text-[13px] text-soft">{item.artist}</span>}
        <Meter value={item.playcount} max={max} />
      </span>
      <span className="flex shrink-0 flex-col items-end text-right">
        <b className="text-[15px] tabular-nums">{formatNumber(item.playcount, lang)}</b>
        <Trend change={change} className="mt-0.5" />
      </span>
    </button>
  );
}

function AlbumsBlock({
  albums,
  changes,
  onOpen,
}: {
  albums: OvItem[];
  changes: (RankChange | null)[] | null;
  onOpen: (index: number) => void;
}) {
  const { lang, t } = useI18n();
  const fmt = (n: number) => formatNumber(n, lang);
  const [expanded, setExpanded] = useState(false);
  const first = albums[0];
  const rest = albums.slice(1, expanded ? undefined : 1 + ALBUM_REST);
  return (
    <>
      {/* Computador: a prateleira à esquerda e as capas seguintes (2 fileiras de 4) à direita. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-8">
      {/* Prateleira: a capa do nº 1 com o vinil saindo por trás, e o nome e os plays ao lado. */}
      <button
        type="button"
        onClick={() => onOpen(0)}
        aria-label={t.overview.open(first.name)}
        className="grid w-full grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-center gap-4 text-left sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-5"
      >
        <span className="relative block aspect-square w-[70%] sm:w-[64%] lg:w-[70%]">
          <span aria-hidden className="ov-shelf-vinyl absolute top-[5%] left-[56%] block aspect-square w-[80%] sm:w-[90%] lg:left-[50%] lg:w-[82%]" />
          <span className="relative block size-full overflow-hidden rounded-md bg-card-2 shadow-[0_14px_30px_rgb(0_0_0/0.4)]">
            <OvImage image={first.image} lookup={first.lookup} name={first.name} size={600} className="size-full text-4xl" />
          </span>
        </span>
        <span className="min-w-0">
          <small className="flex items-center gap-1.5 text-xs font-bold tracking-[0.06em] uppercase" style={{ color: SEC }}>
            {t.overview.albumOfPeriod}
            <Trend change={changes?.[0]} />
          </small>
          <strong className="mt-1.5 line-clamp-3 block text-[clamp(1.25rem,1rem+1.2vw,1.875rem)] leading-[1.05] font-extrabold tracking-tight">
            {first.name}
          </strong>
          <span className="mt-1 block truncate text-sm text-soft">{first.artist}</span>
          <b className="mt-3 block text-xl font-extrabold tabular-nums">{t.overview.plays(fmt(first.playcount))}</b>
        </span>
      </button>

      {rest.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-x-2.5 gap-y-3.5 border-t border-rule pt-4 sm:grid-cols-4 lg:mt-0 lg:border-t-0 lg:pt-0">
          {rest.map((a, k) => {
            const i = k + 1;
            // O nº 10 só completa o 3 × 3 do celular; no computador as fileiras são de 4.
            const onlyPhone = !expanded && k === ALBUM_REST - 1;
            return (
              <button
                key={`${a.artist}-${a.name}`}
                type="button"
                onClick={() => onOpen(i)}
                aria-label={t.overview.open(a.name)}
                className={`block min-w-0 text-left ${onlyPhone ? "sm:hidden" : ""}`}
              >
                <span className="block aspect-square overflow-hidden rounded-md bg-card-2 shadow-[0_4px_10px_rgb(0_0_0/0.25)]">
                  <OvImage image={a.image} lookup={a.lookup} name={a.name} size={300} className="size-full text-2xl" />
                </span>
                <RankName rank={a.rank} name={a.name} small change={changes?.[i]?.status === "new" ? <Trend change={changes[i]} className="self-center" /> : null} />
                <span className="block truncate text-xs text-soft">
                  {a.artist} · {fmt(a.playcount)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      </div>
      {!expanded && albums.length > 1 + ALBUM_REST && <MoreButton onClick={() => setExpanded(true)}>{t.overview.seeUpTo(albums.length)}</MoreButton>}
    </>
  );
}

function TracksBlock({
  tracks,
  changes,
  onOpen,
}: {
  tracks: OvItem[];
  changes: (RankChange | null)[] | null;
  onOpen: (index: number) => void;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const shown = tracks.slice(0, expanded ? undefined : TRACK_ROWS);
  return (
    <>
      <ol className="-mt-2">
        {shown.map((tr, i) => (
          <li key={`${tr.artist}-${tr.name}`} className="[&:first-child>button]:border-t-0">
            <ItemRow item={tr} index={i} change={changes?.[i]} max={tracks[0].playcount} showArtist onOpen={onOpen} />
          </li>
        ))}
      </ol>
      {!expanded && tracks.length > TRACK_ROWS && <MoreButton onClick={() => setExpanded(true)}>{t.overview.seeUpTo(tracks.length)}</MoreButton>}
    </>
  );
}

function GenresCard({ genres, href }: { genres: Promise<Genre[] | null>; href: string }) {
  const { t } = useI18n();
  const [list, setList] = useState<{ source: Promise<Genre[] | null>; value: Genre[] | null } | null>(null);
  useEffect(() => {
    let alive = true;
    genres.then(
      (value) => alive && setList({ source: genres, value }),
      () => alive && setList({ source: genres, value: null }),
    );
    return () => {
      alive = false;
    };
  }, [genres]);
  const value = list?.source === genres ? list.value : undefined;
  if (value === null || (value && value.length === 0)) return null;
  const top = (value ?? []).slice(0, GENRES_SHOWN);
  const sum = top.reduce((s, g) => s + g.weight, 0);

  return (
    <OvCard id="ov-generos" title={t.lists.genres} dot={GENRE_DOT} aside={<CardShortcut href={href} listName={t.lists.genres} />}>
      {value === undefined ? (
        <div aria-hidden className="h-16 animate-pulse rounded-2xl bg-card-2" />
      ) : (
        // Cartaz: o tamanho de cada palavra segue a proporção; nunca passa da largura do cartão.
        <ul className="flex flex-wrap items-baseline gap-x-4 gap-y-1 leading-[0.95] [container-type:inline-size]">
          {top.map((g, i) => {
            const px = Math.round(22 + 46 * Math.sqrt(g.weight / top[0].weight));
            const fit = (100 / (0.62 * Math.max(4, g.name.length))).toFixed(1);
            return (
              <li
                key={g.name}
                className="font-extrabold tracking-[-0.025em] break-words"
                // Cor do gênero puxada para o texto do tema: mais escura no claro, mais clara no escuro.
                style={{ fontSize: `min(${px}px, ${fit}cqi)`, color: `color-mix(in srgb, ${GENRE_COLORS[i]} 72%, var(--color-ink))` }}
              >
                {g.name}
                <span className="ml-1 align-[0.6em] text-[13px] font-semibold tracking-normal text-soft tabular-nums">{sharePct(g.weight, sum)}%</span>
              </li>
            );
          })}
        </ul>
      )}
    </OvCard>
  );
}
