// Busca de prévias de 30 s na API pública da Deezer, só no servidor e com cache por faixa.
import "server-only";

import { cacheLife } from "next/cache";
import { pickDeezerPreview, type TrackPreview } from "./deezer";

const DEEZER_SEARCH_URL = "https://api.deezer.com/search/track";
const USER_AGENT = "sulco/0.1 (projeto não comercial)";
const TIMEOUT_MS = 6000;

/**
 * Links de prévia da Deezer vencem 15 min depois de gerados (depois disso, 403 e nenhum som).
 * O cache fica bem abaixo disso: no servidor, 2 min frescos e no máximo 4 min; somando a CDN
 * da rota GET (até 6 min), o link chega ao navegador com pelo menos 5 min de vida. O navegador
 * ainda confere o prazo antes de tocar (`isPreviewFresh`) e busca de novo se estiver vencendo.
 */
export const PREVIEW_CACHE_SECONDS = 120;

/** Busca a melhor prévia de 30 s na Deezer para `(artist, track)`, com cache compartilhado entre rotas. */
export async function fetchDeezerPreview(artist: string, track: string): Promise<TrackPreview | null> {
  "use cache";
  const url = new URL(DEEZER_SEARCH_URL);
  url.search = new URLSearchParams({ q: `${artist} ${track}`, limit: "8" }).toString();

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      cacheLife({ revalidate: 60, expire: 180 });
      return null;
    }
    const body: unknown = await res.json();
    const match = pickDeezerPreview(body, artist, track);
    cacheLife(match ? { revalidate: PREVIEW_CACHE_SECONDS, expire: PREVIEW_CACHE_SECONDS * 2 } : { revalidate: 3600, expire: 7200 });
    return match;
  } catch {
    cacheLife({ revalidate: 60, expire: 180 });
    return null;
  }
}
