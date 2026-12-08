"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";
import { INTL_LOCALE } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import type { RecentTrack, Scrobble, StandingPeriod } from "@/lib/lastfm/types";
import {
  itemStats,
  matchAlbum,
  matchArtist,
  matchTrack,
  scrobblesOfDay,
  sharePct,
  type ItemStats,
} from "@/lib/overview";
import { rankKey, type RankChange } from "@/lib/rank-change";
import { DayBars, ImagePriority, Trend, type OvItem } from "./parts";
import { AlbumSheet } from "./AlbumSheet";
import { ArtistSheet } from "./ArtistSheet";
import { TrackSheet } from "./TrackSheet";
import { Facts, H4, Kind, Ranked } from "./sheet-parts";

export type Opened =
  | { kind: "artist"; index: number }
  /** Artista pelo nome (ex.: um "parecido"); se estiver no top do período, vira o de cima. */
  | { kind: "artistName"; name: string }
  | { kind: "track"; index: number }
  | { kind: "album"; index: number }
  | { kind: "recent"; track: RecentTrack }
  /** Álbum pelo nome (ex.: tocado na ficha do artista); se estiver no top do período, vira o de cima. */
  | { kind: "albumName"; artist: string; name: string; image: string | null; period?: StandingPeriod }
  /** Música pelo nome (ex.: "Mais de" na ficha de outra música). */
  | { kind: "trackName"; artist: string; name: string }
  | { kind: "day"; index: number };

type Props = {
  opened: Opened | null;
  onClose: () => void;
  /** Abrir outra ficha sem fechar esta (ex.: tocar num artista parecido). */
  onOpen: (next: Opened) => void;
  /** Volta para a ficha anterior (aparece quando uma ficha foi aberta de dentro de outra). */
  onBack: () => void;
  /** Quantas fichas estão empilhadas (1 = só esta). */
  depth: number;
  username: string;
  /** Linha da tabela "Ao longo do tempo" que é o período aberto, se houver. */
  current: StandingPeriod | null;
  artists: OvItem[];
  tracks: OvItem[];
  albums: OvItem[];
  total: number;
  /** Scrobbles do período (só em períodos de até 31 dias), ou null. */
  scrobbles: Scrobble[] | null;
  starts: number[] | null;
  changes: {
    artists: (RankChange | null)[] | null;
    tracks: (RankChange | null)[] | null;
    albums: (RankChange | null)[] | null;
  };
};

/**
 * Ficha de um artista, música, álbum ou dia, aberta por cima da página (no celular, sobe
 * de baixo). Tudo calculado aqui com o que já foi buscado: nada leva para fora do site.
 * Com os scrobbles do período, mostra o dia a dia, as músicas e a primeira e a última vez;
 * em períodos longos, mostra o que os tops dizem.
 */
export function DetailSheet(props: Props) {
  const { opened, onClose, onOpen, onBack, depth } = props;
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  // Onde cada ficha da pilha estava rolada, para "Voltar" devolver ao mesmo ponto.
  const scrolls = useRef<number[]>([]);
  const lastDepth = useRef(0);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const back = depth < lastDepth.current;
    lastDepth.current = depth;
    if (opened && !el.open) el.showModal();
    if (!opened) {
      if (el.open) el.close();
      scrolls.current = [];
      return;
    }
    const top = back ? (scrolls.current[depth] ?? 0) : 0;
    el.scrollTop = top;
    if (top === 0) return;
    // A ficha anterior volta curta e cresce enquanto os dados chegam: tenta por até 1,5 s
    // chegar ao ponto onde estava, e para se a pessoa rolar antes.
    let frame = 0;
    let tries = 0;
    let last = el.scrollTop;
    const restore = () => {
      if (el.scrollTop !== last) return; // a pessoa rolou
      el.scrollTop = top;
      last = el.scrollTop;
      if (last !== top && tries++ < 90) frame = requestAnimationFrame(restore);
    };
    frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [opened, depth]);

  const openFromSheet = (next: Opened) => {
    scrolls.current[depth] = dialog.current?.scrollTop ?? 0;
    onOpen(next);
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-labelledby="ov-sheet-title"
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-black/70 open:motion-safe:animate-sheet sm:m-auto sm:max-w-[34rem] sm:rounded-[28px]"
    >
      {/* Botões presos no topo da ficha (altura zero: não empurram a imagem). */}
      <div className="sticky top-0 z-20 flex h-0 items-start justify-between px-3">
        {depth > 1 ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={t.common.back}
            className="mt-3 flex size-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label={t.common.close}
          className="mt-3 flex size-11 items-center justify-center rounded-full bg-black/55 text-lg text-white backdrop-blur-sm"
        >
          ✕
        </button>
      </div>
      {/* As capas da ficha passam na frente das da página por trás dela. */}
      <ImagePriority.Provider value="high">
        {opened && <SheetBody {...props} opened={opened} onOpen={openFromSheet} />}
      </ImagePriority.Provider>
    </dialog>
  );
}

function SheetBody(props: Props & { opened: Opened }) {
  const { artists, tracks, albums, total, scrobbles, starts, changes, username, current, onOpen } = props;
  let opened = props.opened;
  if (opened.kind === "artistName") {
    const name = opened.name;
    const index = artists.findIndex((a) => rankKey(a.name) === rankKey(name));
    if (index >= 0) opened = { kind: "artist", index };
  }
  // Período em que a ficha do álbum abre (o escolhido em "Suas favoritas" do artista).
  const albumPeriod = opened.kind === "albumName" ? opened.period : undefined;
  if (opened.kind === "albumName") {
    const { artist, name } = opened;
    const index = albums.findIndex((al) => rankKey(al.artist, al.name) === rankKey(artist, name));
    if (index >= 0) opened = { kind: "album", index };
  }
  const { lang, t } = useI18n();
  const s = t.overview.sheet;
  const fmt = (n: number) => formatNumber(n, lang);
  // Com plays mas abaixo de 0,5%, "<1%" em vez de um "0%" que parece "nunca".
  const pct = (n: number) => (n > 0 && sharePct(n, total) === 0 ? "<1%" : `${sharePct(n, total)}%`);
  const days = starts?.length ?? 0;
  const stats = (match: (x: Scrobble) => boolean): ItemStats | null =>
    scrobbles && starts ? itemStats(scrobbles, starts, match) : null;
  const dateTime = (sec: number) =>
    new Intl.DateTimeFormat(INTL_LOCALE[lang], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
      new Date(sec * 1000),
    );
  const dayName = (sec: number) =>
    new Intl.DateTimeFormat(INTL_LOCALE[lang], { weekday: "long", day: "numeric", month: "long" }).format(new Date(sec * 1000));

  const firstLast = (st: ItemStats | null) =>
    st?.first ? (
      <p className="mt-4 rounded-2xl bg-card-2 p-3 text-[15px]">
        {s.firstTime} <b>{dateTime(st.first)}</b>
        <br />
        {s.lastTime} <b>{dateTime(st.last ?? st.first)}</b>
      </p>
    ) : null;
  const perDay = (st: ItemStats | null) =>
    st ? (
      <>
        <H4>{s.whenHeard}</H4>
        <DayBars counts={st.perDay} />
      </>
    ) : null;

  if (opened.kind === "day") {
    if (!scrobbles || !starts) return null;
    const list = scrobblesOfDay(scrobbles, starts, opened.index);
    const who = itemStats(list, starts, () => true).artists.slice(0, 6);
    const first = list[0];
    const last = list.at(-1);
    return (
      <div className="px-5 pt-6 pb-6">
        <Kind>{s.day}</Kind>
        <h3 id="ov-sheet-title" className="mt-1 pr-12 text-3xl leading-none font-extrabold tracking-tight first-letter:uppercase">
          {dayName(starts[opened.index])}
        </h3>
        <p className="mt-1 text-[15px] text-soft">{t.overview.dayCount(fmt(list.length))}</p>
        {who.length > 0 && (
          <>
            <H4>{s.whoPlayed}</H4>
            <Ranked rows={who} />
          </>
        )}
        {first && last && (
          <p className="mt-4 rounded-2xl bg-card-2 p-3 text-[15px]">
            {s.dayStory(new Date(first.playedAt * 1000).getHours(), first.name, last.name)}
          </p>
        )}
      </div>
    );
  }

  if (opened.kind === "artist" || opened.kind === "artistName") {
    const a = opened.kind === "artist" ? artists[opened.index] : null;
    if (opened.kind === "artist" && !a) return null;
    const name = a?.name ?? (opened.kind === "artistName" ? opened.name : "");
    const st = a ? stats(matchArtist(name)) : null;
    const periodBlock = a ? (
      <>
        <Facts
          items={[
            [fmt(a.playcount), s.plays],
            [pct(a.playcount), s.ofPeriod],
            st ? [String(st.daysOn), s.daysOf(days)] : null,
          ]}
        />
        {perDay(st)}
        {firstLast(st)}
      </>
    ) : null;
    return (
      <ArtistSheet
        key={name}
        username={username}
        name={name}
        item={a}
        change={opened.kind === "artist" ? changes.artists?.[opened.index] : null}
        current={current}
        periodBlock={periodBlock}
        onOpenArtist={(other) => onOpen({ kind: "artistName", name: other })}
        onOpenTrack={(artist, track) => onOpen({ kind: "trackName", artist, name: track })}
        onOpenAlbum={(artist, album, image, period) => onOpen({ kind: "albumName", artist, name: album, image, period })}
      />
    );
  }

  if (opened.kind === "album" || opened.kind === "albumName") {
    const a = opened.kind === "album" ? albums[opened.index] : null;
    if (opened.kind === "album" && !a) return null;
    const name = a?.name ?? (opened.kind === "albumName" ? opened.name : "");
    const artist = a?.artist ?? (opened.kind === "albumName" ? opened.artist : "");
    const image = a?.image ?? (opened.kind === "albumName" ? opened.image : null);
    const st = a ? stats(matchAlbum(artist, name)) : null;
    const item: OvItem = a ?? {
      rank: 0,
      name,
      artist,
      playcount: 0,
      image,
      lookup: image ? undefined : { type: "album", artist, name },
    };
    const periodBlock = a ? (
      <>
        <Facts
          items={[
            [fmt(a.playcount), s.plays],
            st ? [String(st.tracks.length), s.tracksHeard] : [pct(a.playcount), s.ofPeriod],
            st ? [String(st.daysOn), s.days] : null,
          ]}
        />
        {perDay(st)}
        {firstLast(st)}
      </>
    ) : null;
    return (
      <AlbumSheet
        key={rankKey(artist, name)}
        username={username}
        name={name}
        artist={artist}
        item={item}
        kindLine={
          <>
            {s.album}
            {a && opened.kind === "album" && (
              <>
                {" "}
                · {s.rank(a.rank)} <Trend change={changes.albums?.[opened.index]} className="ml-1" />
              </>
            )}
          </>
        }
        current={current}
        startPeriod={albumPeriod ?? "overall"}
        periodBlock={periodBlock}
        onOpenArtist={(other) => onOpen({ kind: "artistName", name: other })}
        onOpenTrack={(who, track) => onOpen({ kind: "trackName", artist: who, name: track })}
      />
    );
  }

  // Música da lista, das últimas tocadas ou aberta pelo nome.
  const base =
    opened.kind === "track"
      ? tracks[opened.index]
      : opened.kind === "recent"
        ? { name: opened.track.name, artist: opened.track.artist, image: opened.track.imageUrl, rank: 0, playcount: 0 }
        : opened.kind === "trackName"
          ? { name: opened.name, artist: opened.artist, image: null, rank: 0, playcount: 0 }
          : null;
  if (!base) return null;
  const topIndex = tracks.findIndex((tr) => rankKey(tr.artist, tr.name) === rankKey(base.artist, base.name));
  const top = topIndex >= 0 ? tracks[topIndex] : null;
  const st = stats(matchTrack(base.artist, base.name));
  const plays = st?.plays ?? top?.playcount ?? 0;
  const item: OvItem = top ?? {
    ...base,
    lookup: base.image ? undefined : { type: "track", artist: base.artist, name: base.name },
  };
  const periodBlock =
    plays > 0 ? (
      <>
        <Facts
          items={[
            [fmt(plays), s.plays],
            [pct(plays), s.ofPeriod],
            st ? [String(st.daysOn), s.days] : null,
          ]}
        />
        {perDay(st)}
        {firstLast(st)}
      </>
    ) : st ? (
      // Com os scrobbles do período, o zero é certo.
      <p className="rounded-2xl bg-card-2 p-3 text-[15px]">{s.notInPeriod}</p>
    ) : null;
  return (
    <TrackSheet
      key={rankKey(base.artist, base.name)}
      username={username}
      name={base.name}
      artist={base.artist}
      album={opened.kind === "recent" ? opened.track.album || null : null}
      item={item}
      kindLine={
        <>
          {s.track}
          {top && (
            <>
              {" "}
              · {s.rank(top.rank)} <Trend change={changes.tracks?.[topIndex]} className="ml-1" />
            </>
          )}
        </>
      }
      current={current}
      periodBlock={periodBlock}
      onOpenArtist={(name) => onOpen({ kind: "artistName", name })}
      onOpenTrack={(artist, name) => onOpen({ kind: "trackName", artist, name })}
    />
  );
}
