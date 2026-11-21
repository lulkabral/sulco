import type { NextRequest } from "next/server";
import { getAlbumInfo } from "@/lib/lastfm/client";
import { CACHE_SECONDS, handleRouteError, jsonError, jsonOk } from "@/lib/lastfm/http";
import { validateAlbumName, validateArtistName } from "@/lib/lastfm/validate";

// GET /api/lastfm/album?artist=NOME&album=NOME -> { artist, album, imageUrl, trackCount }
// Capa e contagem de faixas (o gráfico do ano não traz imagens). Quase nunca muda: cache de 30 dias.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const album = validateAlbumName(params.get("album"));
  if (!album.ok) return jsonError("BAD_REQUEST", album.message);

  try {
    const { imageUrl, trackCount } = await getAlbumInfo(artist.value, album.value);
    return jsonOk(
      { artist: artist.value, album: album.value, imageUrl, trackCount },
      CACHE_SECONDS.month,
      CACHE_SECONDS.day,
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
