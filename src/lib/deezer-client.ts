// Chamadas só leitura e com cache à busca pública da Deezer para capas ausentes e fotos de artista.
import "server-only";

import { cacheLife } from "next/cache";
import {
  pickDeezerAlbumCover,
  pickDeezerArtistPicture,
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

  const picture = pickDeezerArtistPicture(result.body, artist);
  cacheLife(picture ? CACHE_HIT : CACHE_MISS);
  return picture;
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
