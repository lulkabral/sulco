import type { NextRequest } from "next/server";
import { mapWithLimit } from "@/lib/genres";
import { jsonError, jsonOk } from "@/lib/lastfm/http";
import { validateArtistName, validateTrackName } from "@/lib/lastfm/validate";
import type { TrackPreview } from "@/lib/preview/deezer";
import { fetchDeezerPreview, PREVIEW_CACHE_SECONDS } from "@/lib/preview/server";

const MAX_BATCH = 20;
const BATCH_CONCURRENCY = 4;

const EMPTY_PREVIEW = { previewUrl: null, link: null, title: null, artist: null } as const;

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
    return jsonOk(EMPTY_PREVIEW, 300, 120);
  }
  // Na CDN, s-maxage + stale-while-revalidate (o dobro) somam no máximo 6 min; no navegador, 1 min.
  return jsonOk(match, PREVIEW_CACHE_SECONDS, 60);
}

type BatchItem = { artist?: unknown; track?: unknown };

// POST /api/preview { tracks: [{ artist, track }, ...] } -> { results: (TrackPreview | null)[] }
// Agrupa o pré-carregamento da trilha do Beatback numa única chamada HTTP (máx. 20 faixas, 4 por vez).
export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError("BAD_REQUEST", "Corpo JSON inválido.");
  }

  const tracks = (raw as { tracks?: unknown })?.tracks;
  if (!Array.isArray(tracks) || tracks.length === 0 || tracks.length > MAX_BATCH) {
    return jsonError("BAD_REQUEST", `Envie entre 1 e ${MAX_BATCH} faixas.`);
  }

  const validated: ({ artist: string; track: string; key: string } | null)[] = [];
  const unique = new Map<string, { artist: string; track: string }>();

  for (const entry of tracks as BatchItem[]) {
    if (!entry || typeof entry !== "object") {
      return jsonError("BAD_REQUEST", "Cada faixa precisa ter artista e título.");
    }
    const artist = validateArtistName(typeof entry.artist === "string" ? entry.artist : null);
    const track = validateTrackName(typeof entry.track === "string" ? entry.track : null);
    if (!artist.ok || !track.ok) {
      validated.push(null);
      continue;
    }
    const key = `${artist.value.toLowerCase()}\u0000${track.value.toLowerCase()}`;
    validated.push({ artist: artist.value, track: track.value, key });
    if (!unique.has(key)) unique.set(key, { artist: artist.value, track: track.value });
  }

  const uniqueList = [...unique.entries()];
  const fetched = await mapWithLimit(uniqueList, BATCH_CONCURRENCY, async ([key, item]) => {
    const match = await fetchDeezerPreview(item.artist, item.track);
    return [key, match] as const;
  });
  const byKey = new Map<string, TrackPreview | null>(fetched);

  const results = validated.map((v) => (v ? (byKey.get(v.key) ?? null) : null));
  return Response.json({ results }, { headers: { "Cache-Control": "no-store" } });
}
