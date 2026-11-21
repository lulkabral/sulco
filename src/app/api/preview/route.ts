import { cacheLife } from "next/cache";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/lastfm/http";
import { validateArtistName, validateTrackName } from "@/lib/lastfm/validate";
import { pickDeezerPreview, type TrackPreview } from "@/lib/preview/deezer";

const DEEZER_SEARCH_URL = "https://api.deezer.com/search/track";
const USER_AGENT = "sulco/0.1 (projeto não comercial)";
const TIMEOUT_MS = 6000;
/** Links de prévia da Deezer têm assinatura com prazo curto: cache de 15 min é seguro e protege contra picos. */
const PREVIEW_CACHE_SECONDS = 900;

async function fetchDeezerPreview(artist: string, track: string): Promise<TrackPreview | null> {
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

// GET /api/preview?artist=NOME&track=MUSICA -> { previewUrl, link, title, artist }
// Rota fechada só leitura que consulta apenas a busca pública da Deezer (sem proxy de áudio).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const track = validateTrackName(params.get("track"));
  if (!track.ok) return jsonError("BAD_REQUEST", track.message);

  const match = await fetchDeezerPreview(artist.value, track.value);
  if (!match) {
    return jsonOk({ previewUrl: null, link: null, title: null, artist: null }, 300);
  }
  return jsonOk(match, PREVIEW_CACHE_SECONDS, 300);
}
