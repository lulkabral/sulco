"use client";

import { useEffect, useState } from "react";
import {
  artistStanding,
  enoughOfArtist,
  favoriteAlbums,
  favoriteTracks,
  PROFILE_ALBUMS,
  PROFILE_TRACKS,
  sameArtist,
} from "@/lib/artist-profile";
import {
  STANDING_PERIODS,
  type ArtistFavorites,
  type ArtistProfile,
  type ProfileStandings,
  type StandingPeriod,
} from "@/lib/lastfm/types";
import { libraryOf } from "@/lib/library";
import type { ProfileState } from "./profile-data";

type Loaded<T> = { key: string; attempt: number; data: T | null; status: "loading" | "ready" | "error" };

/**
 * Uma parte da ficha que sai das listas da pessoa. `load` avisa cada pedaço por `show` (o que já
 * dá para mostrar) e devolve o resultado final. Se falhar, o que já apareceu fica, com o erro.
 */
function useLibraryPart<T>(key: string | null, load: (show: (data: T) => void) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Loaded<T> | null>(null);
  useEffect(() => {
    if (key === null) return;
    let alive = true;
    const set = (data: T | null, status: Loaded<T>["status"]) => {
      if (!alive) return;
      setState((prev) => {
        const same = prev?.key === key && prev.attempt === attempt;
        // Uma lista falhou e a outra chegou depois: mostra o que veio, mas o erro continua.
        const failed = same && prev.status === "error";
        return { key, attempt, data: data ?? (same ? prev.data : null), status: failed ? "error" : status };
      });
    };
    load((data) => set(data, "loading")).then(
      (data) => set(data, "ready"),
      () => set(null, "error"),
    );
    return () => {
      alive = false;
    };
    // `load` só depende do que está em `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const current = key !== null && state?.key === key && state.attempt === attempt ? state : null;
  return {
    status: current?.status ?? "loading",
    data: current?.data ?? null,
    retry: () => setAttempt((n) => n + 1),
  };
}

/** Os nomes do artista que valem nas listas: o que a pessoa abriu e o que o Last.fm corrigiu. */
const namesOf = (asked: string, profile: ArtistProfile) => [asked, profile.artist];

/** "Ao longo do tempo": plays e posição do artista em cada período. Sem a ficha, ainda carregando. */
export function useArtistStandings(
  username: string,
  asked: string,
  profile: ArtistProfile | null,
): ProfileState<ProfileStandings> {
  const part = useLibraryPart<ProfileStandings>(profile && JSON.stringify([username, asked]), async () => {
    // Nunca ouviu (ex.: um "Parecido"): 0 em tudo, sem ler lista nenhuma.
    if (profile!.userPlays === 0) return { standings: STANDING_PERIODS.map((period) => ({ period, plays: 0, rank: null })) };
    const names = namesOf(asked, profile!);
    const is = sameArtist(names);
    return {
      standings: await Promise.all(
        STANDING_PERIODS.map(async (period) => {
          const list = await libraryOf(username).read("artists", period, (items) => items.some((a) => is(a.name)));
          return artistStanding(period, list, names, profile!.userPlays);
        }),
      ),
    };
  });
  if (part.status === "error") return { status: "error", retry: part.retry };
  return part.status === "ready" && part.data ? { status: "ready", data: part.data } : { status: "loading" };
}

export type FavoritesPart = ArtistFavorites & {
  /** Ainda pode aparecer mais no fim da lista. */
  moreTracks: boolean;
  moreAlbums: boolean;
};

/**
 * Músicas e álbuns favoritos do artista no período. Mostra logo o que já achou: as listas vêm em
 * ordem de plays, então o que chega depois só entra no fim.
 */
export function useArtistFavorites(username: string, asked: string, profile: ArtistProfile, period: StandingPeriod) {
  return useLibraryPart<FavoritesPart>(JSON.stringify([username, asked, period]), async (show) => {
    let now: FavoritesPart = { period, tracks: [], albums: [], moreTracks: true, moreAlbums: true };
    if (profile.userPlays === 0) return { ...now, moreTracks: false, moreAlbums: false };
    const names = namesOf(asked, profile);
    // A soma dos plays só diz "não sobra nenhum" na lista de sempre.
    const plays = period === "overall" ? profile.userPlays : null;
    const library = libraryOf(username);
    const update = (patch: Partial<FavoritesPart>) => {
      now = { ...now, ...patch };
      show(now);
    };
    await Promise.all([
      library
        .read("tracks", period, enoughOfArtist(names, PROFILE_TRACKS, plays), (l) => update({ tracks: favoriteTracks(l.items, names) }))
        .then((l) => update({ tracks: favoriteTracks(l.items, names), moreTracks: false })),
      library
        .read("albums", period, enoughOfArtist(names, PROFILE_ALBUMS, plays), (l) => update({ albums: favoriteAlbums(l.items, names) }))
        .then((l) => update({ albums: favoriteAlbums(l.items, names), moreAlbums: false })),
    ]);
    return now;
  });
}
