import type { NextRequest } from "next/server";
import { isBeatbackLiveNow } from "@/lib/beatback/dates";
import { BeatbackLoadError, loadBeatback, type JsonFetcher } from "@/lib/beatback/loader";
import { encodeStreamEvent, type BeatbackStreamEvent } from "@/lib/beatback/stream";
import { encodePart } from "@/lib/profile-stream";
import { getDeezerAlbumCover, getDeezerArtistPicture, getDeezerTrackCover } from "@/lib/deezer-client";
import {
  getAlbumInfo,
  getArtistCover,
  getAlbumProfile,
  getAlbumTracks,
  getArtistProfile,
  getTrackProfile,
  getArtistStats,
  getArtistTags,
  getChart,
  getLibraryPage,
  getRecentTracks,
  getScrobblePage,
  getTop,
  getTrackInfo,
  getUserInfo,
  isClosedRange,
  isGenreTag,
  searchAlbums,
  findArtistAlbum,
} from "@/lib/lastfm/client";
import { errorBody, LastfmError } from "@/lib/lastfm/errors";
import { CACHE_SECONDS, handleRouteError, jsonError, jsonOk } from "@/lib/lastfm/http";
import {
  MAX_YEAR_RANGE_SECONDS,
  validateAlbumName,
  validateArtistName,
  validateChartLimit,
  validateLimit,
  validatePage,
  validatePeriod,
  validateRange,
  validateSearchQuery,
  validateTopType,
  validateTrackName,
  validateUsername,
} from "@/lib/lastfm/validate";
import {
  LIBRARY_PAGE,
  LIBRARY_PAGES,
  LIBRARY_SHORT,
  STANDING_PERIODS,
  type StandingPeriod,
} from "@/lib/lastfm/types";
import { fetchDeezerPreview } from "@/lib/preview/server";
import { mapWithLimit } from "@/lib/genres";
import { IMAGE_BATCH } from "@/lib/image-batch";

type EndpointHandler = (params: URLSearchParams, signal: AbortSignal) => Promise<Response>;

const isGifUrl = (url: string | null | undefined): boolean => Boolean(url && /\.gif(?:$|\?)/i.test(url));

async function fetchAlbumPayload(artist: string, album: string, preferDeezer = false) {
  if (preferDeezer) {
    const imageUrl =
      (await getDeezerAlbumCover(artist, album)) ??
      (await getDeezerArtistPicture(artist)) ??
      (await getArtistCover(artist));
    return { artist, album, imageUrl, trackCount: null };
  }
  const [{ imageUrl, trackCount }, deezerCover] = await Promise.all([
    getAlbumInfo(artist, album),
    getDeezerAlbumCover(artist, album),
  ]);
  const staticLastfm = isGifUrl(imageUrl) ? null : imageUrl;
  let finalImageUrl = deezerCover ?? staticLastfm;
  if (!finalImageUrl) {
    const fallbackArtist = await getArtistCover(artist);
    finalImageUrl = (isGifUrl(fallbackArtist) ? null : fallbackArtist) ?? (await getDeezerArtistPicture(artist)) ?? imageUrl;
  }
  return { artist, album, imageUrl: finalImageUrl, trackCount };
}

async function fetchArtistPayload(name: string) {
  const imageUrl = (await getDeezerArtistPicture(name)) ?? (await getArtistCover(name));
  return { artist: name, imageUrl };
}

async function fetchArtistStatsPayload(name: string) {
  const { listeners, playcount, country } = await getArtistStats(name);
  return { artist: name, listeners, playcount, country };
}

async function fetchTrackPayload(artist: string, track: string, preferDeezer = false) {
  if (preferDeezer) {
    const imageUrl =
      (await getDeezerTrackCover(artist, track)) ??
      (await getDeezerArtistPicture(artist)) ??
      (await getArtistCover(artist));
    return { artist, track, imageUrl, durationSec: null, album: null };
  }
  const [{ imageUrl, durationSec, album }, deezerTrackCover] = await Promise.all([
    getTrackInfo(artist, track),
    getDeezerTrackCover(artist, track),
  ]);
  let finalImageUrl = deezerTrackCover;
  if (!finalImageUrl && album?.title) {
    finalImageUrl = await getDeezerAlbumCover(album.artist || artist, album.title);
  }
  if (!finalImageUrl) {
    finalImageUrl = isGifUrl(imageUrl) ? null : imageUrl;
  }
  if (!finalImageUrl) {
    const fallbackArtist = await getArtistCover(artist);
    finalImageUrl = (isGifUrl(fallbackArtist) ? null : fallbackArtist) ?? (await getDeezerArtistPicture(artist)) ?? imageUrl;
  }
  return {
    artist,
    track,
    imageUrl: finalImageUrl,
    durationSec,
    album: album?.title ?? null,
  };
}

// GET /api/lastfm/user?user=USERNAME
async function handleUser(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);

  try {
    return jsonOk(await getUserInfo(user.value), CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/top?user=USERNAME&type=artists|albums|tracks&period=7day&limit=10
async function handleTop(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const type = validateTopType(params.get("type"));
  if (!type.ok) return jsonError("BAD_REQUEST", type.message);
  const period = validatePeriod(params.get("period"));
  if (!period.ok) return jsonError("BAD_REQUEST", period.message);
  const limit = validateLimit(params.get("limit"));
  if (!limit.ok) return jsonError("BAD_REQUEST", limit.message);

  try {
    const data = await getTop(user.value, type.value, period.value, limit.value);
    return jsonOk(data, CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/scrobbles?user=USERNAME&from=TIMESTAMP&to=TIMESTAMP&page=1
async function handleScrobbles(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const range = validateRange(params.get("from"), params.get("to"));
  if (!range.ok) return jsonError("BAD_REQUEST", range.message);
  const page = validatePage(params.get("page"));
  if (!page.ok) return jsonError("BAD_REQUEST", page.message);

  try {
    const { from, to } = range.value;
    const data = await getScrobblePage(user.value, from, to, page.value);
    const closed = isClosedRange(to, Date.now() / 1000);
    // Mês encerrado não muda: a CDN guarda 1 dia e o navegador 1 hora (trocar de aba fica instantâneo).
    return closed
      ? jsonOk(data, CACHE_SECONDS.day, 3600)
      : jsonOk(data, CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/recent?user=USERNAME
// Últimas faixas ("Tocadas recentemente"), com a que está tocando agora: 1 minuto de cache.
async function handleRecent(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);

  try {
    return jsonOk(await getRecentTracks(user.value), CACHE_SECONDS.live, CACHE_SECONDS.live);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/chart?user=USERNAME&type=artists|albums|tracks&from=TIMESTAMP&to=TIMESTAMP[&limit=200]
async function handleChart(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const type = validateTopType(params.get("type"));
  if (!type.ok) return jsonError("BAD_REQUEST", type.message);
  const range = validateRange(params.get("from"), params.get("to"), MAX_YEAR_RANGE_SECONDS);
  if (!range.ok) return jsonError("BAD_REQUEST", range.message);
  const limit = validateChartLimit(params.get("limit"));
  if (!limit.ok) return jsonError("BAD_REQUEST", limit.message);

  try {
    const { from, to } = range.value;
    const data = await getChart(user.value, type.value, from, to, limit.value);
    // Intervalo encerrado não muda: CDN 1 dia, navegador 1 hora. Intervalo aberto: CDN 10 min, navegador 5 min.
    return isClosedRange(to, Date.now() / 1000)
      ? jsonOk(data, CACHE_SECONDS.day, 3600)
      : jsonOk(data, CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/tags?artist=NOME
async function handleTags(params: URLSearchParams): Promise<Response> {
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);

  try {
    return jsonOk(await getArtistTags(artist.value), CACHE_SECONDS.week, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/tag?name=TAG -> { tag, genre }: a tag parece gênero? (tag.getInfo)
async function handleTag(params: URLSearchParams): Promise<Response> {
  const tag = validateArtistName(params.get("name"));
  if (!tag.ok) return jsonError("BAD_REQUEST", tag.message);
  return jsonOk({ tag: tag.value, genre: await isGenreTag(tag.value) }, CACHE_SECONDS.month, CACHE_SECONDS.week);
}

// GET /api/lastfm/album?artist=NOME&album=NOME[&source=deezer] -> { artist, album, imageUrl, trackCount }
async function handleAlbum(params: URLSearchParams): Promise<Response> {
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const album = validateAlbumName(params.get("album"));
  if (!album.ok) return jsonError("BAD_REQUEST", album.message);

  try {
    const payload = await fetchAlbumPayload(artist.value, album.value, params.get("source") === "deezer");
    return jsonOk(payload, payload.imageUrl ? CACHE_SECONDS.month : CACHE_SECONDS.day, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

/** Quantos discos sem capa no Last.fm a busca tenta completar na Deezer (3 por vez). */
const SEARCH_DEEZER_FILL = 6;

// GET /api/lastfm/album-search?q=TEXTO -> { query, results: [{ album, artist, imageUrl }] }
// Busca de discos do Caixote. Disco sem capa no Last.fm tenta a capa da Deezer.
async function handleAlbumSearch(params: URLSearchParams): Promise<Response> {
  const query = validateSearchQuery(params.get("q"));
  if (!query.ok) return jsonError("BAD_REQUEST", query.message);

  try {
    const found = await searchAlbums(query.value);
    // Sem capa: primeiro o mesmo disco nos álbuns do artista (outra grafia do nome), depois a Deezer.
    const missing = found.filter((item) => !item.imageUrl).slice(0, SEARCH_DEEZER_FILL);
    const fixes = await mapWithLimit(missing, 3, async (item) => {
      const same = await findArtistAlbum(item.artist, item.album).catch(() => null);
      if (same) return same;
      const imageUrl = await getDeezerAlbumCover(item.artist, item.album);
      return imageUrl ? { album: item.album, imageUrl } : null;
    });
    const fill = new Map(missing.map((item, i) => [item, fixes[i]]));
    // As grafias repetidas já se juntaram em normalizeAlbumSearch, então trocar o nome não duplica.
    const results = found.map((item) => {
      const fix = fill.get(item);
      return fix ? { ...item, album: fix.album, imageUrl: fix.imageUrl } : item;
    });
    return jsonOk({ query: query.value, results }, CACHE_SECONDS.day, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/artist?name=NOME -> { artist, imageUrl }
async function handleArtist(params: URLSearchParams): Promise<Response> {
  const artist = validateArtistName(params.get("name"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);

  try {
    const payload = await fetchArtistPayload(artist.value);
    return jsonOk(payload, payload.imageUrl ? CACHE_SECONDS.month : CACHE_SECONDS.day, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/images?artist=NOME&artist=NOME... -> { images: [url|null, ...] } (fotos de artista)
// GET /api/lastfm/images?artist=NOME&album=NOME... (pares, na mesma ordem) -> capas de álbum
// Até 10 por pedido, 3 por vez: as mesmas buscas de /artist e /album, para as grades grandes.
async function handleImages(params: URLSearchParams): Promise<Response> {
  const artists = params.getAll("artist").map(validateArtistName);
  const albums = params.getAll("album").map(validateAlbumName);
  if (artists.length === 0 || artists.length > IMAGE_BATCH || (albums.length > 0 && albums.length !== artists.length)) {
    return jsonError("BAD_REQUEST", `Peça de 1 a ${IMAGE_BATCH} imagens por vez.`);
  }
  const invalid = [...artists, ...albums].find((v) => !v.ok);
  if (invalid && !invalid.ok) return jsonError("BAD_REQUEST", invalid.message);

  // Um item que falhar não derruba o lote: vai como null, e a resposta não fica em cache.
  let failed = false;
  const images = await mapWithLimit(artists, 3, async (artist, i) => {
    const album = albums[i];
    if (!artist.ok || (album && !album.ok)) return null;
    try {
      const payload = album ? await fetchAlbumPayload(artist.value, album.value) : await fetchArtistPayload(artist.value);
      return payload.imageUrl;
    } catch {
      failed = true;
      return null;
    }
  });
  if (failed) return Response.json({ images }, { headers: { "Cache-Control": "no-store" } });
  return jsonOk({ images }, images.every(Boolean) ? CACHE_SECONDS.month : CACHE_SECONDS.day, CACHE_SECONDS.day);
}

// GET /api/lastfm/artist-stats?name=NOME -> { artist, listeners, playcount }
async function handleArtistStats(params: URLSearchParams): Promise<Response> {
  const artist = validateArtistName(params.get("name"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);

  try {
    return jsonOk(await fetchArtistStatsPayload(artist.value), CACHE_SECONDS.month, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/track?artist=NOME&track=NOME[&source=deezer] -> { artist, track, imageUrl, durationSec, album }
async function handleTrack(params: URLSearchParams): Promise<Response> {
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const track = validateTrackName(params.get("track"));
  if (!track.ok) return jsonError("BAD_REQUEST", track.message);

  try {
    const payload = await fetchTrackPayload(artist.value, track.value, params.get("source") === "deezer");
    return jsonOk(payload, payload.imageUrl ? CACHE_SECONDS.month : CACHE_SECONDS.day, CACHE_SECONDS.day);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/artist-profile?user=USERNAME&artist=NOME
// Ficha do artista: plays desde sempre, alcance, tags e parecidos.
async function handleArtistProfile(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  try {
    return jsonOk(await getArtistProfile(user.value, artist.value), CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/library?user=USERNAME&type=artists|tracks|albums&period=7day|1month|12month|overall[&size=short|&page=N]
// GET /api/lastfm/library?user=USERNAME&type=...&period=lastMonth&from=TIMESTAMP&to=TIMESTAMP
// Uma página do top da pessoa (200 itens com size=short; senão, 1.000), para as fichas.
async function handleLibrary(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const type = validateTopType(params.get("type"));
  if (!type.ok) return jsonError("BAD_REQUEST", type.message);
  const period = params.get("period") as StandingPeriod;
  if (!STANDING_PERIODS.includes(period)) {
    return jsonError("BAD_REQUEST", `period deve ser um de: ${STANDING_PERIODS.join(", ")}.`);
  }
  try {
    if (period === "lastMonth") {
      const range = validateRange(params.get("from"), params.get("to"));
      if (!range.ok) return jsonError("BAD_REQUEST", range.message);
      return jsonOk(await getLibraryPage(user.value, type.value, range.value), CACHE_SECONDS.short, CACHE_SECONDS.browserShort);
    }
    const short = params.get("size") === "short";
    const page = validatePage(params.get("page"));
    if (!page.ok || page.value > (short ? 1 : LIBRARY_PAGES[type.value])) {
      return jsonError("BAD_REQUEST", "page fora do limite.");
    }
    const limit = short ? LIBRARY_SHORT : LIBRARY_PAGE;
    return jsonOk(
      await getLibraryPage(user.value, type.value, { period, page: page.value, limit }),
      period === "overall" ? CACHE_SECONDS.hour : CACHE_SECONDS.short,
      CACHE_SECONDS.browserShort,
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

/**
 * Ficha em partes (NDJSON): a 1ª linha ("profile") já pronta, e cada uma das outras assim que a
 * promessa dela terminar (na ordem em que terminam). Uma promessa que falha manda null: a ficha
 * mostra o erro só daquela parte, com "Tentar de novo".
 * Sem cache na CDN nem no navegador: o cabeçalho sai antes de saber se todas as partes deram
 * certo, e uma falha guardada mostraria a ficha errada por vários minutos. Os dados do Last.fm
 * por trás já ficam no cache do servidor ("use cache"), então abrir de novo continua rápido.
 */
function partsResponse(profile: unknown, later: Record<string, Promise<unknown>>): Response {
  const encoder = new TextEncoder();
  let open = true;
  const send = (controller: ReadableStreamDefaultController<Uint8Array>, name: string, data: unknown) => {
    if (!open) return;
    try {
      controller.enqueue(encoder.encode(encodePart(name, data)));
    } catch {
      open = false; // A pessoa fechou a ficha: o resto não tem para quem ir.
    }
  };
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      send(controller, "profile", profile);
      await Promise.all(
        Object.entries(later).map(([name, promise]) =>
          promise.catch(() => null).then((data) => send(controller, name, data)),
        ),
      );
      if (open) controller.close();
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Mês anterior opcional (from/to) das rotas de ficha: null se não veio, ou a mensagem de erro. */
function optionalLastMonth(params: URLSearchParams): { ok: true; value: { from: number; to: number } | null } | { ok: false; message: string } {
  if (!params.has("from") && !params.has("to")) return { ok: true, value: null };
  const range = validateRange(params.get("from"), params.get("to"));
  return range.ok ? { ok: true, value: range.value } : range;
}

// GET /api/lastfm/album-profile?user=USERNAME&artist=NOME&album=NOME[&from&to]
// Ficha do álbum em NDJSON: 1ª linha {part:"profile"} (plays desde sempre, alcance), depois
// {part:"standings"} (posição em cada período) e {part:"tracks"} (faixas com os plays de cada uma).
async function handleAlbumProfile(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const album = validateAlbumName(params.get("album"));
  if (!album.ok) return jsonError("BAD_REQUEST", album.message);
  const lastMonth = optionalLastMonth(params);
  if (!lastMonth.ok) return jsonError("BAD_REQUEST", lastMonth.message);

  let result: Awaited<ReturnType<typeof getAlbumProfile>>;
  try {
    result = await getAlbumProfile(user.value, artist.value, album.value, lastMonth.value);
  } catch (err) {
    return handleRouteError(err);
  }
  return partsResponse(result.profile, { standings: result.standings, tracks: result.tracks });
}

/** Faixas de um álbum com os plays de um período (a escolha de período da ficha do álbum). */
async function handleAlbumTracks(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const album = validateAlbumName(params.get("album"));
  if (!album.ok) return jsonError("BAD_REQUEST", album.message);
  const period = params.get("period");
  if (!(STANDING_PERIODS as readonly (string | null)[]).includes(period)) {
    return jsonError("BAD_REQUEST", `period deve ser um de: ${STANDING_PERIODS.join(", ")}.`);
  }
  const lastMonth = optionalLastMonth(params);
  if (!lastMonth.ok) return jsonError("BAD_REQUEST", lastMonth.message);

  try {
    return jsonOk(
      await getAlbumTracks(user.value, artist.value, album.value, period as StandingPeriod, lastMonth.value),
      CACHE_SECONDS.short,
      CACHE_SECONDS.browserShort,
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

// GET /api/lastfm/track-profile?user=USERNAME&artist=NOME&track=NOME[&from=TIMESTAMP&to=TIMESTAMP]
// Ficha da música em NDJSON: 1ª linha {part:"profile"} (plays desde sempre, alcance, duração),
// depois {part:"standings"} (posição em cada período e outras do mesmo artista).
async function handleTrackProfile(params: URLSearchParams): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  const artist = validateArtistName(params.get("artist"));
  if (!artist.ok) return jsonError("BAD_REQUEST", artist.message);
  const track = validateTrackName(params.get("track"));
  if (!track.ok) return jsonError("BAD_REQUEST", track.message);
  let lastMonth: { from: number; to: number } | null = null;
  if (params.has("from") || params.has("to")) {
    const range = validateRange(params.get("from"), params.get("to"));
    if (!range.ok) return jsonError("BAD_REQUEST", range.message);
    lastMonth = range.value;
  }

  let result: Awaited<ReturnType<typeof getTrackProfile>>;
  try {
    result = await getTrackProfile(user.value, artist.value, track.value, lastMonth);
  } catch (err) {
    return handleRouteError(err);
  }
  return partsResponse(result.profile, { standings: result.standings });
}

/** Resolve em memória os mesmos pedidos internos que loadBeatback faz no navegador (reusando "use cache"). */
const serverBeatbackFetcher: JsonFetcher = async <T>(rawUrl: string, signal: AbortSignal): Promise<T> => {
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  const parsed = new URL(rawUrl, "http://internal");
  const p = parsed.searchParams;

  try {
    switch (parsed.pathname) {
      case "/api/lastfm/user": {
        const user = validateUsername(p.get("user"));
        if (!user.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await getUserInfo(user.value)) as T;
      }
      case "/api/lastfm/chart": {
        const user = validateUsername(p.get("user"));
        const type = validateTopType(p.get("type"));
        const range = validateRange(p.get("from"), p.get("to"), MAX_YEAR_RANGE_SECONDS);
        const limit = validateChartLimit(p.get("limit"));
        if (!user.ok || !type.ok || !range.ok || !limit.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await getChart(user.value, type.value, range.value.from, range.value.to, limit.value)) as T;
      }
      case "/api/lastfm/scrobbles": {
        const user = validateUsername(p.get("user"));
        const range = validateRange(p.get("from"), p.get("to"));
        const page = validatePage(p.get("page"));
        if (!user.ok || !range.ok || !page.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await getScrobblePage(user.value, range.value.from, range.value.to, page.value)) as T;
      }
      case "/api/lastfm/album": {
        const artist = validateArtistName(p.get("artist"));
        const album = validateAlbumName(p.get("album"));
        if (!artist.ok || !album.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await fetchAlbumPayload(artist.value, album.value)) as T;
      }
      case "/api/lastfm/artist": {
        const name = validateArtistName(p.get("name"));
        if (!name.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await fetchArtistPayload(name.value)) as T;
      }
      case "/api/lastfm/artist-stats": {
        const name = validateArtistName(p.get("name"));
        if (!name.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await fetchArtistStatsPayload(name.value)) as T;
      }
      case "/api/lastfm/tags": {
        const artist = validateArtistName(p.get("artist"));
        if (!artist.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await getArtistTags(artist.value)) as T;
      }
      case "/api/lastfm/tag": {
        const tag = validateArtistName(p.get("name"));
        if (!tag.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return { tag: tag.value, genre: await isGenreTag(tag.value) } as T;
      }
      case "/api/lastfm/track": {
        const artist = validateArtistName(p.get("artist"));
        const track = validateTrackName(p.get("track"));
        if (!artist.ok || !track.ok) throw new BeatbackLoadError("BAD_REQUEST");
        return (await fetchTrackPayload(artist.value, track.value)) as T;
      }
      case "/api/preview": {
        const artist = validateArtistName(p.get("artist"));
        const track = validateTrackName(p.get("track"));
        if (!artist.ok || !track.ok) throw new BeatbackLoadError("BAD_REQUEST");
        const match = await fetchDeezerPreview(artist.value, track.value);
        return (match ?? { previewUrl: null, link: null, title: null, artist: null }) as T;
      }
      default:
        throw new BeatbackLoadError("BAD_REQUEST");
    }
  } catch (err) {
    if (signal.aborted) throw err;
    if (err instanceof BeatbackLoadError) throw err;
    if (err instanceof LastfmError) throw new BeatbackLoadError(err.code);
    throw new BeatbackLoadError("LASTFM_DOWN");
  }
};

// GET /api/lastfm/beatback?user=USERNAME -> stream NDJSON com progresso contínuo e BeatbackData final.
// Troca ~116 requisições HTTP separadas por 1 única chamada, mantendo fila de 4 e "use cache".
async function handleBeatback(params: URLSearchParams, signal: AbortSignal): Promise<Response> {
  const user = validateUsername(params.get("user"));
  if (!user.ok) return jsonError("BAD_REQUEST", user.message);
  if (process.env.NODE_ENV === "production" && !isBeatbackLiveNow()) {
    return jsonError("BAD_REQUEST", "O Beatback ainda não estreou.");
  }

  const encoder = new TextEncoder();
  const ac = new AbortController();
  let closed = false;

  const onAbort = () => ac.abort();
  if (signal.aborted) ac.abort();
  else signal.addEventListener("abort", onAbort, { once: true });

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: BeatbackStreamEvent) => {
        if (closed || ac.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(encodeStreamEvent(event)));
        } catch {
          closed = true;
        }
      };

      void (async () => {
        try {
          const data = await loadBeatback(
            user.value,
            (p) => send({ type: "progress", step: p.step, pct: p.pct }),
            ac.signal,
            undefined,
            serverBeatbackFetcher,
          );
          send({ type: "done", data });
        } catch (err) {
          if (!ac.signal.aborted) {
            const code =
              err instanceof BeatbackLoadError || err instanceof LastfmError ? err.code : "LASTFM_DOWN";
            send({ type: "error", code });
          }
        } finally {
          signal.removeEventListener("abort", onAbort);
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Cliente já fechou a conexão.
            }
          }
        }
      })();
    },
    cancel() {
      closed = true;
      ac.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Lista fechada de endpoints aceitos em `/api/lastfm/[endpoint]`. */
const HANDLERS: Record<string, EndpointHandler> = {
  user: handleUser,
  top: handleTop,
  scrobbles: handleScrobbles,
  recent: handleRecent,
  chart: handleChart,
  tags: handleTags,
  tag: handleTag,
  album: handleAlbum,
  "album-search": handleAlbumSearch,
  artist: handleArtist,
  images: handleImages,
  "artist-stats": handleArtistStats,
  "artist-profile": handleArtistProfile,
  "track-profile": handleTrackProfile,
  library: handleLibrary,
  "album-profile": handleAlbumProfile,
  "album-tracks": handleAlbumTracks,
  track: handleTrack,
  beatback: handleBeatback,
};

/**
 * Rota única para todos os endpoints de leitura `/api/lastfm/*`.
 * Mantém exatamente as mesmas URLs, validações e tempos de cache, reduzindo
 * de 11 para 1 função de servidor (Vercel Function) por deploy.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ endpoint: string }> },
): Promise<Response> {
  const { endpoint } = await context.params;
  if (!Object.hasOwn(HANDLERS, endpoint)) {
    return Response.json(errorBody("BAD_REQUEST", "Endpoint não encontrado."), {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return HANDLERS[endpoint](request.nextUrl.searchParams, request.signal);
}
