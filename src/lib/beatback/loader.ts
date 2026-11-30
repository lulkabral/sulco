// Orquestrador de dados do Beatback 2026 no navegador.
// Todas as chamadas passam pelas NOSSAS rotas (/api/lastfm/* e /api/preview),
// respeitando o limite de 3 a 4 requisições simultâneas e degradando sem travar se algo falhar.

import { computeCheckedGenres, mapWithLimit, type Genre } from "@/lib/genres";
import {
  ERROR_CODES,
  type AlbumInfoResponse,
  type ArtistStatsResponse,
  type ArtistTag,
  type ArtistTagsResponse,
  type ChartResponse,
  type ErrorCode,
  type TopAlbum,
  type TopArtist,
  type TopTrack,
  type UserInfo,
} from "@/lib/lastfm/types";
import { estimateMinutes } from "@/lib/minutes";
import { yearRange } from "@/lib/months";
import type { TrackPreview } from "@/lib/preview/deezer";
import { computePassport, isCountryCode, type CountryCode, type MusicalPassport } from "./countries";

const knownCountry = (code: string | null | undefined): CountryCode | null => (code && isCountryCode(code) ? code : null);
import { loadYearMoments, type YearMoments } from "./year-details";
import { albumKey, type SoundTrack } from "./soundtrack";
import { BEATBACK_YEAR } from "./dates";
import { artistKey, computeFullAlbumListens, computeRecordShelf, type RecordShelf } from "./stats";

/** Teto de chamadas simultâneas ao Last.fm na carga inteira (regra do projeto: 3 a 4). */
const LASTFM_SLOTS = 4;
/** Prévias da Deezer (outra API): duas por vez. */
const PREVIEW_SLOTS = 2;
const CONCURRENCY = 4;
const YEAR_ARTIST_LIMIT = 200;
const TOP_ALBUM_COVERS = 9;
const SHELF_ARTISTS = 15;
const MINUTE_TRACKS = 8;
const PREVIEW_CANDIDATES = 5;
const MAX_PREVIEWS = 3;
const SOUNDTRACK_POOL = 60;
const ALBUM_TRACK_LOOKUPS = 3;

export class BeatbackLoadError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
    this.name = "BeatbackLoadError";
  }
}

/** Fila simples: no máximo `max` tarefas ao mesmo tempo, na ordem em que chegaram. */
function createGate(max: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    if (active >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
}

type Get = <T>(url: string) => Promise<T>;

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new BeatbackLoadError("LASTFM_DOWN");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    const code = body?.error?.code;
    throw new BeatbackLoadError((ERROR_CODES as readonly string[]).includes(code) ? code : "LASTFM_DOWN");
  }
  return body as T;
}

export type BeatbackStep = "charts" | "covers" | "details" | "moments";
export type BeatbackProgress = { step: BeatbackStep; pct: number };

export type BeatbackAlbum = TopAlbum & { trackCount: number | null };
export type BeatbackArtist = TopArtist & { imageUrl: string | null };

export type BeatbackData = {
  year: number;
  user: UserInfo;
  empty: boolean;
  totals: {
    plays: number;
    uniqueArtists: number;
    uniqueAlbums: number;
    uniqueTracks: number;
  };
  minutes: number;
  topArtists: BeatbackArtist[];
  topAlbums: BeatbackAlbum[];
  topTracks: TopTrack[];
  /** As mais ouvidas do ano, de onde a trilha sorteia as músicas variadas. */
  soundtrackPool: SoundTrack[];
  /** Uma música do álbum nº 1 (a mais ouvida dele), para a trilha da estante. */
  albumTrack: SoundTrack | null;
  albumOfYear: { album: BeatbackAlbum; fullListens: number | null } | null;
  recordShelf: RecordShelf | null;
  passport: MusicalPassport;
  genres: Genre[] | null;
  previews: TrackPreview[];
  /** Top 15 artistas com os ouvintes no Last.fm (para as regras dos selos). */
  artistListeners: { name: string; plays: number; rank: number; listeners: number | null }[];
  /** Dados novos do Beatback v20 (busca dirigida). Null quando o ano está vazio. */
  moments: YearMoments | null;
};

function chartUrl(username: string, type: "artists" | "albums" | "tracks", from: number, to: number, limit?: number) {
  const params = new URLSearchParams({ user: username, type, from: String(from), to: String(to) });
  if (limit !== undefined) params.set("limit", String(limit));
  return `/api/lastfm/chart?${params}`;
}

/** Ignora a falha de uma chamada opcional (mas não o cancelamento). */
async function soft<T>(fn: () => Promise<T>, fallback: T, signal: AbortSignal): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (signal.aborted) throw err;
    return fallback;
  }
}

/** A música mais ouvida do ano que é do álbum nº 1 (ou null se nenhuma bater). */
async function findAlbumTrack(
  album: TopAlbum | null,
  tracks: readonly TopTrack[],
  checked: readonly TopTrack[],
  checkedInfo: readonly { album: string | null }[],
  get: Get,
  signal: AbortSignal,
): Promise<SoundTrack | null> {
  if (!album) return null;
  const target = albumKey(album.name);
  const byArtist = tracks.filter((t) => artistKey(t.artist) === artistKey(album.artist));
  let lookups = 0;
  for (const tr of byArtist) {
    const known = checked.indexOf(tr);
    let name: string | null = null;
    if (known >= 0) name = checkedInfo[known]?.album ?? null;
    else {
      if (lookups >= ALBUM_TRACK_LOOKUPS) break;
      lookups++;
      const url = `/api/lastfm/track?${new URLSearchParams({ artist: tr.artist, track: tr.name })}`;
      name = await soft(async () => (await get<{ album: string | null }>(url)).album ?? null, null, signal);
    }
    if (name && albumKey(name) === target) return { title: tr.name, artist: tr.artist };
  }
  return null;
}

/** Quantas chamadas uma carga costuma fazer (para a barra andar de forma contínua). */
const EXPECTED_CALLS = 65;

/** Passo mostrado na tela, pela porcentagem (as etapas agora rodam juntas). */
const stepFor = (pct: number): BeatbackStep => (pct < 30 ? "charts" : pct < 55 ? "covers" : pct < 80 ? "details" : "moments");

/**
 * Carrega todos os dados do Beatback 2026 de um perfil e monta os indicadores criativos.
 * - Todas as chamadas ao Last.fm passam por uma fila única de 4 (regra do projeto), então as
 *   etapas independentes rodam juntas sem pausas entre elas.
 * - Os momentos do ano (a parte mais longa) começam logo depois dos gráficos do ano.
 * - A barra avança a cada resposta, para a carga nunca parecer travada.
 * Continua funcionando se prévias, fotos ou ouvintes falharem.
 */
export type JsonFetcher = <T>(url: string, signal: AbortSignal) => Promise<T>;

export async function loadBeatback(
  username: string,
  onProgress: (p: BeatbackProgress) => void,
  signal: AbortSignal,
  year = BEATBACK_YEAR,
  fetcher: JsonFetcher = getJson,
): Promise<BeatbackData> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const range2026 = yearRange(year, nowSeconds);
  if (!range2026) throw new BeatbackLoadError("BAD_REQUEST");

  const lastfm = createGate(LASTFM_SLOTS);
  const deezer = createGate(PREVIEW_SLOTS);
  let done = 0;
  let shown = 0;
  const tick = () => {
    done++;
    // Curva que nunca encosta em 100: anda rápido no começo e devagar no fim, sem parar.
    const pct = Math.round(6 + 92 * (1 - Math.exp((-1.4 * done) / EXPECTED_CALLS)));
    if (pct > shown) {
      shown = pct;
      onProgress({ step: stepFor(pct), pct });
    }
  };
  const get: Get = (url) =>
    (url.startsWith("/api/lastfm/") ? lastfm : deezer)(async () => {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      try {
        return await fetcher(url, signal);
      } finally {
        if (!signal.aborted) tick();
      }
    });

  onProgress({ step: "charts", pct: 6 });

  // 1) Perfil + 3 gráficos do ano.
  const [user, artistsChart, albumsChart, tracksChart] = await Promise.all([
    get<UserInfo>(`/api/lastfm/user?${new URLSearchParams({ user: username })}`),
    get<ChartResponse>(chartUrl(username, "artists", range2026.from, range2026.to, YEAR_ARTIST_LIMIT)),
    get<ChartResponse>(chartUrl(username, "albums", range2026.from, range2026.to, 50)),
    // Até 500 músicas: a lista completa diz se uma faixa de 2025 não tocou em 2026 (faixa escondida).
    get<ChartResponse>(chartUrl(username, "tracks", range2026.from, range2026.to, 500)),
  ]);

  const rawArtists = artistsChart.items as TopArtist[];
  const rawAlbums = albumsChart.items as TopAlbum[];
  const rawTracks = tracksChart.items as TopTrack[];
  const totalPlays = artistsChart.totalPlays;

  if (totalPlays === 0 || rawArtists.length === 0) {
    return {
      year,
      user,
      empty: true,
      totals: { plays: 0, uniqueArtists: 0, uniqueAlbums: 0, uniqueTracks: 0 },
      minutes: 0,
      topArtists: [],
      topAlbums: [],
      topTracks: [],
      soundtrackPool: [],
      albumTrack: null,
      albumOfYear: null,
      recordShelf: null,
      passport: { countries: [], totalCountries: 0 },
      genres: null,
      previews: [],
      artistListeners: [],
      moments: null,
    };
  }

  // 2) Os momentos do ano (a parte mais longa) começam já, em paralelo com o resto.
  const rangePrev = yearRange(year - 1, nowSeconds);
  const hadPrevYear = rangePrev !== null && (user.registeredAt === 0 || user.registeredAt < range2026.from);
  const momentsJob = loadYearMoments(
    {
      username,
      year,
      nowSeconds,
      yearRange: range2026,
      totalPlays,
      yearTracks: tracksChart,
      topArtists: rawArtists,
      prevRange: hadPrevYear && rangePrev ? { from: rangePrev.from, to: rangePrev.to } : null,
    },
    get,
    signal,
  );

  // 3) Prévias de 30 s via Deezer para as top músicas (até 3 válidas), também em paralelo.
  const previewsJob = Promise.all(
    rawTracks.slice(0, PREVIEW_CANDIDATES).map((tr) =>
      soft(
        async () => {
          const url = `/api/preview?${new URLSearchParams({ artist: tr.artist, track: tr.name })}`;
          const res = await get<{ previewUrl: string | null; link: string | null; title: string | null; artist: string | null }>(url);
          return res.previewUrl && res.title && res.artist
            ? { previewUrl: res.previewUrl, link: res.link, title: res.title, artist: res.artist }
            : null;
        },
        null as TrackPreview | null,
        signal,
      ),
    ),
  ).then((list) => list.filter((p): p is TrackPreview => p !== null).slice(0, MAX_PREVIEWS));

  // Se a carga for cancelada no meio, estas duas falham antes de serem esperadas: sem aviso no console.
  momentsJob.catch(() => {});
  previewsJob.catch(() => {});

  // 4) Capas dos Top 9 álbuns (+ número de faixas na mesma chamada) e durações das músicas.
  const top9AlbumsRaw = rawAlbums.slice(0, TOP_ALBUM_COVERS);
  const minuteTracks = rawTracks.slice(0, MINUTE_TRACKS);
  const shelfSlice = rawArtists.slice(0, SHELF_ARTISTS);
  const [albumInfos, trackDurations, statsList, tagsList] = await Promise.all([
    mapWithLimit(top9AlbumsRaw, CONCURRENCY, (a) =>
      soft(
        () => get<AlbumInfoResponse>(`/api/lastfm/album?${new URLSearchParams({ artist: a.artist, album: a.name })}`),
        { artist: a.artist, album: a.name, imageUrl: null, trackCount: null } as AlbumInfoResponse,
        signal,
      ),
    ),
    mapWithLimit(minuteTracks, CONCURRENCY, (tr) =>
      soft(
        async () => {
          const url = `/api/lastfm/track?${new URLSearchParams({ artist: tr.artist, track: tr.name })}`;
          const info = await get<{ durationSec: number | null; album: string | null }>(url);
          return { plays: tr.playcount, durationSec: info.durationSec, album: info.album ?? null };
        },
        { plays: tr.playcount, durationSec: null, album: null },
        signal,
      ),
    ),
    // 5) Ouvintes (garimpo) e tags (gêneros e passaporte) dos 15 artistas mais ouvidos.
    mapWithLimit(shelfSlice, CONCURRENCY, (a) =>
      soft(
        () => get<ArtistStatsResponse>(`/api/lastfm/artist-stats?${new URLSearchParams({ name: a.name })}`),
        { artist: a.name, listeners: null, playcount: null } as ArtistStatsResponse,
        signal,
      ),
    ),
    mapWithLimit(shelfSlice, CONCURRENCY, (a) =>
      soft(
        async (): Promise<ArtistTag[] | null> => (await get<ArtistTagsResponse>(`/api/lastfm/tags?${new URLSearchParams({ artist: a.name })}`)).tags,
        null,
        signal,
      ),
    ),
  ]);

  const topAlbums: BeatbackAlbum[] = top9AlbumsRaw.map((a, i) => ({
    ...a,
    imageUrl: albumInfos[i]?.imageUrl ?? null,
    trackCount: albumInfos[i]?.trackCount ?? null,
  }));
  const minutes = estimateMinutes(totalPlays, trackDurations);

  // Capa de álbum por artista (serve de imagem do artista quando não há foto).
  const artistCoverMap = new Map<string, string>();
  for (const a of topAlbums) {
    if (a.imageUrl && !artistCoverMap.has(artistKey(a.artist))) artistCoverMap.set(artistKey(a.artist), a.imageUrl);
  }

  const recordShelf = computeRecordShelf(
    shelfSlice.map((a, i) => ({
      rank: a.rank,
      name: a.name,
      playcount: a.playcount,
      listeners: statsList[i]?.listeners ?? null,
    })),
  );

  const artistsWithTags = shelfSlice.map((a, i) => ({
    name: a.name,
    playcount: a.playcount,
    tags: tagsList[i] ?? [],
  }));
  // Sem tag forte de país, vale o país da biografia (veio na mesma chamada dos ouvintes).
  const passport = computePassport(
    artistsWithTags.map((a, i) => ({ ...a, bioCountry: knownCountry(statsList[i]?.country) })),
  );

  // Gêneros conferidos, a música do álbum nº 1 e a foto do artista do cult, juntos.
  const gem = recordShelf?.hiddenGem ?? null;
  const [genres, albumTrack, gemPhoto] = await Promise.all([
    tagsList.some((t) => t !== null)
      ? computeCheckedGenres(artistsWithTags, (tag) =>
          soft(async () => (await get<{ genre: boolean }>(`/api/lastfm/tag?${new URLSearchParams({ name: tag })}`)).genre !== false, true, signal),
        )
      : Promise.resolve(null),
    findAlbumTrack(topAlbums[0] ?? null, rawTracks, minuteTracks, trackDurations, get, signal),
    gem && !artistCoverMap.has(artistKey(gem.name))
      ? soft(async () => (await get<{ imageUrl: string | null }>(`/api/lastfm/artist?${new URLSearchParams({ name: gem.name })}`)).imageUrl, null, signal)
      : Promise.resolve(null),
  ]);
  if (gem && gemPhoto) artistCoverMap.set(artistKey(gem.name), gemPhoto);

  const [moments, previews] = await Promise.all([momentsJob, previewsJob]);
  onProgress({ step: "moments", pct: 100 });

  const top1Album = topAlbums[0] ?? null;
  return {
    year,
    user,
    empty: false,
    totals: {
      plays: totalPlays,
      uniqueArtists: artistsChart.totalItems,
      uniqueAlbums: albumsChart.totalItems,
      uniqueTracks: tracksChart.totalItems,
    },
    minutes,
    topArtists: rawArtists.slice(0, 15).map((a) => ({
      ...a,
      imageUrl: artistCoverMap.get(artistKey(a.name)) ?? null,
    })),
    topAlbums,
    topTracks: rawTracks.slice(0, 10),
    soundtrackPool: rawTracks.slice(0, SOUNDTRACK_POOL).map((t) => ({ title: t.name, artist: t.artist })),
    albumTrack,
    albumOfYear: top1Album ? { album: top1Album, fullListens: computeFullAlbumListens(top1Album.playcount, top1Album.trackCount) } : null,
    recordShelf,
    passport,
    genres,
    previews,
    artistListeners: shelfSlice.map((a, i) => ({
      name: a.name,
      plays: a.playcount,
      rank: a.rank,
      listeners: statsList[i]?.listeners ?? null,
    })),
    moments,
  };
}
