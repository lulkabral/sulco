// Chamadas só leitura e com cache à busca pública da Deezer para capas ausentes e fotos de artista.
import "server-only";

import { cacheLife } from "next/cache";
import {
  albumIdWithImage,
  albumMainArtistId,
  deezerImageHash,
  normalizeDeezerTracks,
  pickDeezerAlbumCover,
  pickDeezerAlbumId,
  pickDeezerArtist,
  pickDeezerTrackCover,
  simplifySearchTitle,
  stripEditionSuffix,
} from "./deezer";

const USER_AGENT = "sulco/0.1 (projeto não comercial)";
const TIMEOUT_MS = 6000;

const CACHE_HIT = { revalidate: 2_592_000, expire: 5_184_000 } as const; // 30 dias
const CACHE_MISS = { revalidate: 86_400, expire: 604_800 } as const; // 1 dia
const CACHE_ERROR = { revalidate: 60, expire: 180 } as const; // erro passageiro / cota

type SearchResult = { ok: true; body: unknown } | { ok: false };

async function searchDeezer(endpoint: "album" | "artist" | "track", query: string, limit: number): Promise<SearchResult> {
  const url = new URL(`https://api.deezer.com/search/${endpoint}`);
  url.search = new URLSearchParams({ q: query, limit: String(limit) }).toString();

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false };
    const body: unknown = await res.json();
    if (!body || typeof body !== "object" || "error" in body) return { ok: false };
    return { ok: true, body };
  } catch {
    return { ok: false };
  }
}

/** Lista deduplicada de variações do título para tentar na busca da Deezer (original -> sem edição -> sem subtítulo). */
function titleVariants(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const candidate of [raw.trim(), stripEditionSuffix(raw), simplifySearchTitle(raw)]) {
    const key = candidate.toLowerCase();
    if (!candidate || seen.has(key)) continue;
    seen.add(key);
    out.push(candidate);
  }
  return out;
}

/** Capa de álbum via Deezer (tenta original, sem sufixo de edição e sem subtítulo). */
export async function getDeezerAlbumCover(artist: string, album: string): Promise<string | null> {
  "use cache";
  const variants = titleVariants(album);
  let cover: string | null = null;

  for (const variant of variants) {
    const res = await searchDeezer("album", `${artist} ${variant}`, 8);
    if (!res.ok) {
      cacheLife(CACHE_ERROR);
      return null;
    }
    cover = pickDeezerAlbumCover(res.body, artist, album) ?? pickDeezerAlbumCover(res.body, artist, variant);
    if (cover) break;
  }

  cacheLife(cover ? CACHE_HIT : CACHE_MISS);
  return cover;
}

/** Foto oficial do artista via Deezer (`limit=15` para incluir o perfil principal entre homônimos). */
export async function getDeezerArtistPicture(artist: string): Promise<string | null> {
  "use cache";
  const result = await searchDeezer("artist", artist, 15);
  if (!result.ok) {
    cacheLife(CACHE_ERROR);
    return null;
  }

  const found = pickDeezerArtist(result.body, artist);
  const picture = found && !(await isOtherArtistCover(found.id, found.url)) ? found.url : null;
  cacheLife(picture ? CACHE_HIT : CACHE_MISS);
  return picture;
}

/** Busca simples na API pública da Deezer (sem a pesquisa); falha vira `null`. */
async function getDeezer(path: string): Promise<unknown> {
  try {
    const res = await fetch(`https://api.deezer.com/${path}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    return body && typeof body === "object" && !("error" in body) ? body : null;
  } catch {
    return null;
  }
}

/**
 * A "foto" do artista é, na verdade, a capa de um disco de outra pessoa em que ele participa?
 * (Ex.: a Deezer mostra a capa de "FRITA", da Lexa, como foto de Katy da Voz e as Abusadas.)
 * Até 2 chamadas a mais, só na 1ª vez (o resultado fica 30 dias em cache). Erro: mantém a foto.
 */
async function isOtherArtistCover(artistId: number | null, url: string): Promise<boolean> {
  const hash = deezerImageHash(url);
  if (artistId === null || !hash) return false;
  const albums = await getDeezer(`artist/${artistId}/albums?limit=100`);
  const albumId = albumIdWithImage(albums, hash);
  if (albumId === null) return false;
  const mainArtist = albumMainArtistId(await getDeezer(`album/${albumId}`));
  return mainArtist !== null && mainArtist !== artistId;
}

/** Capa do álbum de uma faixa via Deezer (tenta original, sem sufixo de edição e sem subtítulo). */
export async function getDeezerTrackCover(artist: string, track: string): Promise<string | null> {
  "use cache";
  const variants = titleVariants(track);
  let cover: string | null = null;

  for (const variant of variants) {
    const res = await searchDeezer("track", `${artist} ${variant}`, 8);
    if (!res.ok) {
      cacheLife(CACHE_ERROR);
      return null;
    }
    cover = pickDeezerTrackCover(res.body, artist, track) ?? pickDeezerTrackCover(res.body, artist, variant);
    if (cover) break;
  }

  cacheLife(cover ? CACHE_HIT : CACHE_MISS);
  return cover;
}

/**
 * Faixas de um álbum pela Deezer (busca o álbum, depois `album/{id}/tracks`), para quando o
 * Last.fm não tem a lista (lançamentos recentes, como STARRGIRL). Sem achar, lista vazia.
 */
export async function getDeezerAlbumTracks(
  artist: string,
  album: string,
): Promise<{ name: string; durationSec: number | null }[]> {
  "use cache";
  let id: number | null = null;
  for (const variant of titleVariants(album)) {
    const res = await searchDeezer("album", `${artist} ${variant}`, 8);
    if (!res.ok) {
      cacheLife(CACHE_ERROR);
      return [];
    }
    id = pickDeezerAlbumId(res.body, artist, album) ?? pickDeezerAlbumId(res.body, artist, variant);
    if (id) break;
  }
  if (!id) {
    cacheLife(CACHE_MISS);
    return [];
  }
  try {
    const res = await fetch(`https://api.deezer.com/album/${id}/tracks?limit=100`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = res.ok ? await res.json() : null;
    const tracks = body && typeof body === "object" && !("error" in body) ? normalizeDeezerTracks(body) : null;
    cacheLife(tracks === null ? CACHE_ERROR : tracks.length ? CACHE_HIT : CACHE_MISS);
    return tracks ?? [];
  } catch {
    cacheLife(CACHE_ERROR);
    return [];
  }
}
