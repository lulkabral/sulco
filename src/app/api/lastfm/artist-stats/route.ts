import type { NextRequest } from "next/server";
import { getArtistStats } from "@/lib/lastfm/client";
import { CACHE_SECONDS, handleRouteError, jsonError, jsonOk } from "@/lib/lastfm/http";
import { validateArtistName } from "@/lib/lastfm/validate";

// GET /api/lastfm/artist-stats?name=NOME -> { artist, listeners, playcount }
// Alcance global do artista no Last.fm (usado pelo Beatback para Mainstream vs. Garimpo).
// Cache longo de 30 dias compartilhado entre todos os usuários.
export async function GET(request: NextRequest) {
  const artist = validateArtistName(request.nextUrl.searchParams.get("name"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);

  try {
    const { listeners, playcount } = await getArtistStats(artist.value);
    return jsonOk(
      { artist: artist.value, listeners, playcount },
      CACHE_SECONDS.month,
      CACHE_SECONDS.day,
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
