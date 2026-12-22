// Contas puras da ficha do artista: posição em cada
// período, músicas e álbuns do artista no top de sempre e etiquetas. Nenhuma chamada de rede.

import type { ArtistFavorites, ArtistStanding, LibraryItem, StandingPeriod } from "@/lib/lastfm/types";
import { rankKey } from "@/lib/rank-change";

/** Quantas músicas e álbuns de sempre a ficha mostra. */
export const PROFILE_TRACKS = 10;
export const PROFILE_ALBUMS = 8;
/** Na ficha do álbum, quantas faixas fora do top de sempre perguntar uma a uma (track.getInfo). */
export const PROFILE_ALBUM_LOOKUPS = 20;
/** Quantas outras músicas do mesmo artista a ficha da música mostra. */
export const PROFILE_MORE_TRACKS = 5;
/** Quantas etiquetas e artistas parecidos. */
export const PROFILE_TAGS = 4;
export const PROFILE_SIMILAR = 6;
/** Quantos itens pedir nos tops do usuário (o máximo que o Last.fm entrega numa página). */
export const PROFILE_TOP_LIMIT = 1000;

/** O artista pode ter vindo com outro nome (autocorreção): aceita qualquer um deles. */
export function sameArtist(names: readonly string[]) {
  const keys = new Set(names.filter(Boolean).map((n) => rankKey(n)));
  return (name: string) => keys.has(rankKey(name));
}

/** Separadores de artistas creditados juntos ("Beyoncé, The Weeknd", "X • Y", "X & Y", "X feat. Y"). */
const CREDIT_SEP = /\s*(?:[,•&+/;·]|\s(?:x|feat\.?|ft\.?|featuring|with)\s)\s*/;
const CREDIT_SEP_START = /^\s*(?:[,•&+/;·]|(?:x|feat\.?|ft\.?|featuring|with)\s)/;

/**
 * Como `sameArtist`, mas aceita também o artista creditado junto com outros, do jeito que
 * alguns aplicativos mandam o scrobble ("Beyoncé, The Weeknd" para "6 INCH"). A página do
 * álbum no Last.fm conta essas músicas no disco; a ficha do álbum faz o mesmo.
 */
export function creditsArtist(names: readonly string[]) {
  const keys = new Set(names.filter(Boolean).map((n) => rankKey(n)));
  return (name: string) => {
    const k = rankKey(name);
    if (keys.has(k)) return true;
    for (const key of keys) {
      if (k.startsWith(key) && CREDIT_SEP_START.test(k.slice(key.length))) return true;
    }
    return k.split(CREDIT_SEP).some((part) => keys.has(part.trim()));
  };
}

/**
 * Plays e posição do artista numa lista em ordem. Fora da lista: 0 plays se a lista estiver
 * completa (não ouviu), ou null se ela foi cortada (não dá para saber).
 */
export function standingOf<T extends { name: string; playcount: number }>(
  items: readonly T[],
  complete: boolean,
  names: readonly string[] | ((item: T) => boolean),
): { plays: number | null; rank: number | null } {
  const is = typeof names === "function" ? names : (item: T) => sameArtist(names)(item.name);
  const index = items.findIndex(is);
  if (index >= 0) return { plays: items[index].playcount, rank: index + 1 };
  return { plays: complete ? 0 : null, rank: null };
}

/** Itens (músicas ou álbuns) do artista, na ordem da lista, até `max`. */
export function itemsOfArtist<T extends { artist?: string; playcount: number }>(
  items: readonly T[],
  names: readonly string[],
  max: number,
): T[] {
  const is = sameArtist(names);
  return items.filter((item) => is(item.artist ?? "") && item.playcount > 0).slice(0, max);
}

/**
 * Já tem as favoritas do artista nesta parte do top (em ordem de plays): `max` itens dele, ou
 * os plays dos itens achados já somam tudo o que a pessoa ouviu dele (não sobra nenhum).
 */
export function enoughOfArtist(names: readonly string[], max: number, userPlays: number | null) {
  return (items: readonly LibraryItem[]) => {
    const found = itemsOfArtist(items, names, max);
    if (found.length >= max) return true;
    return userPlays !== null && found.reduce((n, item) => n + item.playcount, 0) >= userPlays;
  };
}

/** Músicas favoritas do artista numa parte do top da pessoa. */
export function favoriteTracks(items: readonly LibraryItem[], names: readonly string[]): ArtistFavorites["tracks"] {
  return itemsOfArtist(items, names, PROFILE_TRACKS).map((t) => ({ name: t.name, plays: t.playcount }));
}

/** Álbuns favoritos do artista numa parte do top da pessoa. */
export function favoriteAlbums(items: readonly LibraryItem[], names: readonly string[]): ArtistFavorites["albums"] {
  return itemsOfArtist(items, names, PROFILE_ALBUMS).map((a) => ({
    name: a.name,
    plays: a.playcount,
    imageUrl: a.imageUrl ?? null,
  }));
}

/**
 * Linha do artista na tabela "Ao longo do tempo". Em "Sempre", se ele ficou fora das páginas
 * lidas, os plays vêm da ficha do Last.fm (a posição fica sem saber).
 */
export function artistStanding(
  period: StandingPeriod,
  list: { items: readonly LibraryItem[]; complete: boolean },
  names: readonly string[],
  userPlays: number | null,
): ArtistStanding {
  const { plays, rank } = standingOf(list.items, list.complete, names);
  return { period, plays: period === "overall" && plays === null ? userPlays : plays, rank };
}

/**
 * Tag com cara de gênero ou estilo, e não de marcação pessoal: sem números ("wsum 91.7 fm"),
 * até 3 palavras e sem começar com "the" ("the flower garden"). Nas músicas aparece muito disso.
 */
function looksLikeLabel(tag: string): boolean {
  return !/\d/.test(tag) && tag.split(/\s+/).length <= 3 && !tag.startsWith("the ");
}

/** Tags sem as que só repetem o nome do artista ou não dizem nada ("seen live"), em minúsculas. */
export function profileTags(tags: readonly string[], names: readonly string[]): string[] {
  const is = sameArtist(names);
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase();
    if (!tag || is(tag) || tag === "seen live" || out.includes(tag) || !looksLikeLabel(tag)) continue;
    out.push(tag);
    if (out.length === PROFILE_TAGS) break;
  }
  return out;
}

/**
 * Mês anterior ao de `now`, no relógio do aparelho: começo, último segundo e o mês (0–11),
 * para a linha "Novembro" da tabela "Ao longo do tempo".
 */
export function previousMonth(now: Date): { from: number; to: number; year: number; month: number } {
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  return { from: start.getTime() / 1000, to: end.getTime() / 1000 - 1, year: start.getFullYear(), month: start.getMonth() };
}

/** A mesma música (nome e artista, aceitando os nomes autocorrigidos). */
export function sameTrack(names: readonly string[], artists: readonly string[]) {
  const isArtist = sameArtist(artists);
  const isName = sameArtist(names);
  return (item: { name: string; artist: string }) => isName(item.name) && isArtist(item.artist);
}

/** Minutos ouvindo a música: plays × duração, arredondado. Sem duração, null. */
export function listenMinutes(plays: number | null, durationSec: number | null): number | null {
  if (!plays || !durationSec) return null;
  return Math.round((plays * durationSec) / 60);
}

/**
 * Nome de música para comparar entre a lista do disco e o histórico: sem maiúsculas e sem
 * participações ("Woman Commando (feat. Anitta)" = "Woman Commando").
 */
export function trackKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/\s*[([](?:feat|ft|with|com)\.?\s[^)\]]*[)\]]/g, "")
    .replace(/\s+-\s+(?:feat|ft)\.?\s.*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Chave mais solta: "X - Y", "X (Y)" e "X [Y]" viram "x y". Serve para achar a mesma faixa
 * escrita de outro jeito no histórico ("PIENSO EN TU MIRÁ - Cap.3: Celos" no histórico e
 * "PIENSO EN TU MIRÁ (Cap.3: Celos)" no disco).
 */
export function looseTrackKey(name: string): string {
  return trackKey(name)
    .replace(/\s+-\s+/g, " ")
    .replace(/[()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Plays de cada faixa do disco, achados no top de músicas da pessoa (só as do artista, mesmo
 * creditado junto com outros: `creditsArtist`), em 3 passadas, cada música do histórico usada uma vez só:
 * 1. nome igual (sem "feat.");
 * 2. nome igual na chave solta ("X - Y" = "X (Y)");
 * 3. o nome mais curto começa o mais longo ("Mio Cristo" e "Mio Cristo Piange Diamanti";
 *    "Dios Es Un Stalker (versión Francotiradora)" e "Dios Es Un Stalker"), só com 2+ palavras.
 * Faixa que não achou: 0 se o top estiver completo, null se foi cortado.
 */
export function albumTrackPlays(
  albumTracks: readonly { name: string }[],
  userTracks: readonly { name: string; artist: string; playcount: number }[],
  artists: readonly string[],
  complete: boolean,
): (number | null)[] {
  const isArtist = creditsArtist(artists);
  const mine = userTracks
    .filter((t) => isArtist(t.artist))
    .map((t) => ({ key: trackKey(t.name), loose: looseTrackKey(t.name), plays: t.playcount, used: false }));
  const result: (number | null)[] = albumTracks.map(() => null);
  const albumKeys = albumTracks.map((t) => ({ key: trackKey(t.name), loose: looseTrackKey(t.name) }));

  const pass = (match: (album: (typeof albumKeys)[number], user: (typeof mine)[number]) => boolean, sum: boolean) => {
    albumKeys.forEach((album, i) => {
      if (result[i] !== null) return;
      const found = mine.filter((u) => !u.used && match(album, u));
      if (found.length === 0) return;
      // Nome igual: soma as grafias repetidas. Nome parecido: fica com a mais ouvida.
      const chosen = sum ? found : [found.reduce((a, b) => (b.plays > a.plays ? b : a))];
      chosen.forEach((u) => (u.used = true));
      result[i] = chosen.reduce((n, u) => n + u.plays, 0);
    });
  };
  const words = (key: string) => key.split(" ").length;
  pass((a, u) => a.key === u.key, true);
  pass((a, u) => a.loose === u.loose, true);
  pass((a, u) => {
    const [short, long] = a.loose.length <= u.loose.length ? [a.loose, u.loose] : [u.loose, a.loose];
    return words(short) >= 2 && long.startsWith(`${short} `);
  }, false);

  return result.map((plays) => plays ?? (complete ? 0 : null));
}

/**
 * Faixas do disco como o Last.fm mostra na página do álbum: só as que a pessoa ouviu, da mais
 * para a menos ouvida (empate fica na ordem do disco). `disc` é a posição no disco (1, 2...).
 */
export function heardTracks<T extends { plays: number | null }>(tracks: readonly T[]): (T & { disc: number })[] {
  return tracks
    .map((t, i) => ({ ...t, disc: i + 1 }))
    .filter((t) => (t.plays ?? 0) > 0)
    .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.disc - b.disc);
}
