// Orquestrador de dados do Beatback 2026 e do Set B2B no navegador.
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
import { computeB2B, type B2BResult } from "./b2b";
import { computePassport, type MusicalPassport } from "./countries";
import { loadYearMoments, type YearMoments } from "./year-details";
import { BEATBACK_YEAR, quarterRanges, type QuarterId } from "./dates";
import {
  artistKey,
  computeEqualizerAndArchetype,
  computeFullAlbumListens,
  computeObsessions,
  computeQuarters,
  computeRecordShelf,
  computeVinylStack,
  computeYearDuel,
  type EqualizerProfile,
  type ObsessionBreakdown,
  type QuartersBreakdown,
  type RecordShelf,
  type VinylStack,
  type YearDuel,
} from "./stats";

const CONCURRENCY = 3;
const YEAR_ARTIST_LIMIT = 200;
const TOP_ALBUM_COVERS = 9;
const SHELF_ARTISTS = 15;
const MINUTE_TRACKS = 8;
const PREVIEW_CANDIDATES = 5;
const MAX_PREVIEWS = 3;

export class BeatbackLoadError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
    this.name = "BeatbackLoadError";
  }
}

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

export type BeatbackStep = "charts" | "quarters" | "covers" | "details" | "audio" | "moments";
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
  vinylStack: VinylStack;
  topArtists: BeatbackArtist[];
  topAlbums: BeatbackAlbum[];
  topTracks: TopTrack[];
  albumOfYear: { album: BeatbackAlbum; fullListens: number | null } | null;
  obsessions: ObsessionBreakdown;
  quarters: QuartersBreakdown & { covers: Partial<Record<QuarterId, string | null>> };
  yearDuel: (YearDuel & {
    crownFromCover: string | null;
    breakoutCover: string | null;
    movedOnCover: string | null;
  }) | null;
  recordShelf: RecordShelf | null;
  passport: MusicalPassport;
  genres: Genre[] | null;
  equalizer: EqualizerProfile;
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

async function fetchArtistCoverSafe(name: string, signal: AbortSignal): Promise<string | null> {
  try {
    const url = `/api/lastfm/artist?${new URLSearchParams({ name })}`;
    return (await getJson<{ imageUrl: string | null }>(url, signal)).imageUrl;
  } catch (err) {
    if (signal.aborted) throw err;
    return null;
  }
}

async function fetchAlbumInfoSafe(artist: string, album: string, signal: AbortSignal): Promise<AlbumInfoResponse> {
  try {
    const url = `/api/lastfm/album?${new URLSearchParams({ artist, album })}`;
    return await getJson<AlbumInfoResponse>(url, signal);
  } catch (err) {
    if (signal.aborted) throw err;
    return { artist, album, imageUrl: null, trackCount: null };
  }
}

/**
 * Carrega todos os dados do Beatback 2026 de um perfil e monta os indicadores criativos.
 * Respeita o teto de 3–4 chamadas simultâneas e continua funcionando se prévias ou ouvintes falharem.
 */
export async function loadBeatback(
  username: string,
  onProgress: (p: BeatbackProgress) => void,
  signal: AbortSignal,
  year = BEATBACK_YEAR,
): Promise<BeatbackData> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const range2026 = yearRange(year, nowSeconds);
  if (!range2026) throw new BeatbackLoadError("BAD_REQUEST");

  onProgress({ step: "charts", pct: 10 });

  // 1) Perfil + 3 gráficos do ano (4 chamadas juntas — limite do projeto).
  const [user, artistsChart, albumsChart, tracksChart] = await Promise.all([
    getJson<UserInfo>(`/api/lastfm/user?${new URLSearchParams({ user: username })}`, signal),
    getJson<ChartResponse>(chartUrl(username, "artists", range2026.from, range2026.to, YEAR_ARTIST_LIMIT), signal),
    getJson<ChartResponse>(chartUrl(username, "albums", range2026.from, range2026.to, 50), signal),
    // Até 200 músicas: a lista completa diz se uma faixa de 2025 não tocou em 2026 (faixa escondida).
    getJson<ChartResponse>(chartUrl(username, "tracks", range2026.from, range2026.to, 200), signal),
  ]);

  const rawArtists = artistsChart.items as TopArtist[];
  const rawAlbums = albumsChart.items as TopAlbum[];
  const rawTracks = tracksChart.items as TopTrack[];
  const totalPlays = artistsChart.totalPlays;

  if (totalPlays === 0 || rawArtists.length === 0) {
    const emptyStack = computeVinylStack(0);
    const emptyObs = computeObsessions([], 0);
    const emptyQuarters = computeQuarters([]);
    return {
      year,
      user,
      empty: true,
      totals: { plays: 0, uniqueArtists: 0, uniqueAlbums: 0, uniqueTracks: 0 },
      minutes: 0,
      vinylStack: emptyStack,
      topArtists: [],
      topAlbums: [],
      topTracks: [],
      albumOfYear: null,
      obsessions: emptyObs,
      quarters: { ...emptyQuarters, covers: {} },
      yearDuel: null,
      recordShelf: null,
      passport: { countries: [], totalCountries: 0 },
      genres: null,
      equalizer: computeEqualizerAndArchetype({
        totalPlays: 0,
        uniqueArtists: 0,
        top1Share: 0,
        top5Share: 0,
        top5AlbumPlays: 0,
        top5TrackPlays: 0,
        undergroundPct: null,
        newArtistsPct: null,
        trajectory: "varied",
        loyalCrown: false,
      }),
      previews: [],
      artistListeners: [],
      moments: null,
    };
  }

  // 2) Trimestres de 2026 + 2025 inteiro (só se a conta já existia antes de 2026).
  onProgress({ step: "quarters", pct: 32 });
  const qRanges = quarterRanges(year, nowSeconds);
  const rangePrev = yearRange(year - 1, nowSeconds);
  const hadPrevYear = rangePrev !== null && (user.registeredAt === 0 || user.registeredAt < range2026.from);

  type QuarterTask = { kind: "q"; id: QuarterId; from: number; to: number } | { kind: "prev"; from: number; to: number };
  const tasks: QuarterTask[] = [
    ...qRanges.map((q) => ({ kind: "q" as const, id: q.id, from: q.from, to: q.to })),
    ...(hadPrevYear && rangePrev ? [{ kind: "prev" as const, from: rangePrev.from, to: rangePrev.to }] : []),
  ];

  const periodResults = await mapWithLimit(tasks, CONCURRENCY, async (task) => {
    try {
      const limit = task.kind === "prev" ? YEAR_ARTIST_LIMIT : 5;
      const chart = await getJson<ChartResponse>(chartUrl(username, "artists", task.from, task.to, limit), signal);
      return { task, chart };
    } catch (err) {
      if (signal.aborted) throw err;
      return { task, chart: null };
    }
  });

  const quarterInputs = qRanges.map((q) => {
    const found = periodResults.find((r) => r.task.kind === "q" && r.task.id === q.id)?.chart;
    const leader = (found?.items[0] as TopArtist | undefined) ?? null;
    const leaderAlbum = leader
      ? rawAlbums.find((a) => artistKey(a.artist) === artistKey(leader.name)) ?? null
      : null;
    return {
      id: q.id,
      totalPlays: found?.totalPlays ?? 0,
      topArtist: leader ? { name: leader.name, playcount: leader.playcount } : null,
      topAlbum: leaderAlbum ? { name: leaderAlbum.name, artist: leaderAlbum.artist, playcount: leaderAlbum.playcount } : null,
    };
  });

  const prevChart = periodResults.find((r) => r.task.kind === "prev")?.chart ?? null;
  const prevArtists = (prevChart?.items as TopArtist[] | undefined) ?? [];
  const prevTotal = prevChart?.totalPlays ?? 0;

  const quartersBase = computeQuarters(quarterInputs);
  const duelBase = computeYearDuel(rawArtists, totalPlays, prevArtists, prevTotal);

  // 3) Capas dos Top 9 álbuns (+ trackCount na mesma chamada!) e durações para estimar minutos.
  onProgress({ step: "covers", pct: 55 });
  const top9AlbumsRaw = rawAlbums.slice(0, TOP_ALBUM_COVERS);
  const albumInfos = await mapWithLimit(top9AlbumsRaw, CONCURRENCY, (a) => fetchAlbumInfoSafe(a.artist, a.name, signal));
  const topAlbums: BeatbackAlbum[] = top9AlbumsRaw.map((a, i) => ({
    ...a,
    imageUrl: albumInfos[i]?.imageUrl ?? null,
    trackCount: albumInfos[i]?.trackCount ?? null,
  }));

  // Mapa rápido artista -> capa já encontrada nos Top 9 álbuns (economiza chamadas!).
  const artistCoverMap = new Map<string, string>();
  for (const a of topAlbums) {
    if (a.imageUrl && !artistCoverMap.has(artistKey(a.artist))) {
      artistCoverMap.set(artistKey(a.artist), a.imageUrl);
    }
  }

  // Busca capas faltantes só para os artistas que aparecem em destaque (Top 5, Q1-Q4 e Duelo).
  const featuredArtists = new Set<string>();
  for (const a of rawArtists.slice(0, 5)) featuredArtists.add(a.name);
  for (const q of quartersBase.quarters) if (q.topArtist) featuredArtists.add(q.topArtist.name);
  if (duelBase) {
    if (duelBase.crown.type === "handoff") featuredArtists.add(duelBase.crown.fromArtist);
    if (duelBase.breakout) featuredArtists.add(duelBase.breakout.name);
    if (duelBase.movedOn) featuredArtists.add(duelBase.movedOn.name);
  }
  const missingCoverArtists = [...featuredArtists].filter((name) => !artistCoverMap.has(artistKey(name)));
  await mapWithLimit(missingCoverArtists, CONCURRENCY, async (name) => {
    const img = await fetchArtistCoverSafe(name, signal);
    if (img) artistCoverMap.set(artistKey(name), img);
  });

  // Durações das top músicas para estimar os minutos reais do ano.
  const minuteTracks = rawTracks.slice(0, MINUTE_TRACKS);
  const trackDurations = await mapWithLimit(minuteTracks, CONCURRENCY, async (tr) => {
    try {
      const url = `/api/lastfm/track?${new URLSearchParams({ artist: tr.artist, track: tr.name })}`;
      const info = await getJson<{ durationSec: number | null }>(url, signal);
      return { plays: tr.playcount, durationSec: info.durationSec };
    } catch (err) {
      if (signal.aborted) throw err;
      return { plays: tr.playcount, durationSec: null };
    }
  });
  const minutes = estimateMinutes(totalPlays, trackDurations);

  // 4) Alcance global (Mainstream vs. Garimpo) + Tags (Gêneros + Passaporte Musical).
  // Concorrência 2 em cada braço => no máximo 4 chamadas simultâneas ao Last.fm (regra do projeto).
  onProgress({ step: "details", pct: 78 });
  const shelfSlice = rawArtists.slice(0, SHELF_ARTISTS);
  const [statsList, tagsList] = await Promise.all([
    mapWithLimit(shelfSlice, 2, async (a) => {
      try {
        const url = `/api/lastfm/artist-stats?${new URLSearchParams({ name: a.name })}`;
        return await getJson<ArtistStatsResponse>(url, signal);
      } catch (err) {
        if (signal.aborted) throw err;
        return { artist: a.name, listeners: null, playcount: null };
      }
    }),
    mapWithLimit(shelfSlice, 2, async (a): Promise<ArtistTag[] | null> => {
      try {
        const url = `/api/lastfm/tags?${new URLSearchParams({ artist: a.name })}`;
        return (await getJson<ArtistTagsResponse>(url, signal)).tags;
      } catch (err) {
        if (signal.aborted) throw err;
        return null;
      }
    }),
  ]);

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
  const passport = computePassport(artistsWithTags);

  let genres: Genre[] | null = null;
  if (tagsList.some((t) => t !== null)) {
    const isGenre = async (tag: string) => {
      try {
        const url = `/api/lastfm/tag?${new URLSearchParams({ name: tag })}`;
        return (await getJson<{ genre: boolean }>(url, signal)).genre !== false;
      } catch (err) {
        if (signal.aborted) throw err;
        return true;
      }
    };
    genres = await computeCheckedGenres(artistsWithTags, isGenre);
  }

  // 5) Prévias de 30 s via Deezer para as top músicas (até 3 faixas válidas, sem travar se falhar).
  onProgress({ step: "audio", pct: 92 });
  const previews: TrackPreview[] = [];
  for (const tr of rawTracks.slice(0, PREVIEW_CANDIDATES)) {
    if (previews.length >= MAX_PREVIEWS || signal.aborted) break;
    try {
      const url = `/api/preview?${new URLSearchParams({ artist: tr.artist, track: tr.name })}`;
      const res = await getJson<{ previewUrl: string | null; link: string | null; title: string | null; artist: string | null }>(
        url,
        signal,
      );
      if (res.previewUrl && res.title && res.artist) {
        previews.push({ previewUrl: res.previewUrl, link: res.link, title: res.title, artist: res.artist });
      }
    } catch (err) {
      if (signal.aborted) throw err;
    }
  }

  const vinylStack = computeVinylStack(minutes);
  const obsessions = computeObsessions(rawArtists, totalPlays);
  const top1Album = topAlbums[0] ?? null;
  const albumOfYear = top1Album
    ? { album: top1Album, fullListens: computeFullAlbumListens(top1Album.playcount, top1Album.trackCount) }
    : null;

  const top5AlbumPlays = rawAlbums.slice(0, 5).reduce((s, a) => s + a.playcount, 0);
  const top5TrackPlays = rawTracks.slice(0, 5).reduce((s, t) => s + t.playcount, 0);
  const equalizer = computeEqualizerAndArchetype({
    totalPlays,
    uniqueArtists: artistsChart.totalItems,
    top1Share: obsessions.discs[0]?.share ?? 0,
    top5Share: obsessions.top5Share,
    top5AlbumPlays,
    top5TrackPlays,
    undergroundPct: recordShelf?.undergroundPct ?? null,
    newArtistsPct: duelBase?.newArtistsPct ?? null,
    trajectory: quartersBase.trajectory,
    loyalCrown: duelBase?.crown.type === "loyal",
  });

  const quarterCovers: Partial<Record<QuarterId, string | null>> = {};
  for (const q of quartersBase.quarters) {
    quarterCovers[q.id] = q.topArtist ? (artistCoverMap.get(artistKey(q.topArtist.name)) ?? null) : null;
  }

  const yearDuel = duelBase
    ? {
        ...duelBase,
        crownFromCover:
          duelBase.crown.type === "handoff"
            ? (artistCoverMap.get(artistKey(duelBase.crown.fromArtist)) ?? null)
            : (artistCoverMap.get(artistKey(duelBase.crown.artist)) ?? null),
        breakoutCover: duelBase.breakout ? (artistCoverMap.get(artistKey(duelBase.breakout.name)) ?? null) : null,
        movedOnCover: duelBase.movedOn ? (artistCoverMap.get(artistKey(duelBase.movedOn.name)) ?? null) : null,
      }
    : null;

  // 6) Momentos do ano (busca dirigida, seção 11 do plano do Beatback v20).
  onProgress({ step: "moments", pct: 96 });
  const moments = await loadYearMoments(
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
    <T,>(url: string) => getJson<T>(url, signal),
    signal,
  );

  onProgress({ step: "audio", pct: 100 });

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
    vinylStack,
    topArtists: rawArtists.slice(0, 15).map((a) => ({
      ...a,
      imageUrl: artistCoverMap.get(artistKey(a.name)) ?? null,
    })),
    topAlbums,
    topTracks: rawTracks.slice(0, 10),
    albumOfYear,
    obsessions,
    quarters: { ...quartersBase, covers: quarterCovers },
    yearDuel,
    recordShelf,
    passport,
    genres,
    equalizer,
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

export type B2BUserSummary = {
  user: UserInfo;
  totalPlays: number;
  uniqueArtists: number;
  topArtist: TopArtist | null;
  topCover: string | null;
};

export type B2BData = {
  year: number;
  a: B2BUserSummary;
  b: B2BUserSummary;
  result: B2BResult;
  swapCovers: {
    fromAtoB: string | null;
    fromBtoA: string | null;
  };
};

/** Carrega os dois perfis e calcula o Set B2B 2026 em 4 chamadas principais + capas de destaque. */
export async function loadB2B(
  usernameA: string,
  usernameB: string,
  signal: AbortSignal,
  year = BEATBACK_YEAR,
): Promise<B2BData> {
  const range = yearRange(year, Math.floor(Date.now() / 1000));
  if (!range) throw new BeatbackLoadError("BAD_REQUEST");

  const [userA, chartA, userB, chartB] = await Promise.all([
    getJson<UserInfo>(`/api/lastfm/user?${new URLSearchParams({ user: usernameA })}`, signal),
    getJson<ChartResponse>(chartUrl(usernameA, "artists", range.from, range.to, YEAR_ARTIST_LIMIT), signal),
    getJson<UserInfo>(`/api/lastfm/user?${new URLSearchParams({ user: usernameB })}`, signal),
    getJson<ChartResponse>(chartUrl(usernameB, "artists", range.from, range.to, YEAR_ARTIST_LIMIT), signal),
  ]);

  const artistsA = chartA.items as TopArtist[];
  const artistsB = chartB.items as TopArtist[];
  const result = computeB2B(artistsA, chartA.totalPlays, artistsB, chartB.totalPlays);

  // Busca capas só dos 2 líderes + as 2 indicações da "Troca de vinil".
  const namesToFetch = [
    artistsA[0]?.name,
    artistsB[0]?.name,
    result.swap.fromAtoB?.name,
    result.swap.fromBtoA?.name,
  ].filter((n): n is string => Boolean(n));

  const uniqueNames = [...new Set(namesToFetch)];
  const fetched = await mapWithLimit(uniqueNames, CONCURRENCY, async (name) => [
    artistKey(name),
    await fetchArtistCoverSafe(name, signal),
  ] as const);
  const coverByArtist = new Map<string, string | null>(fetched);

  return {
    year,
    a: {
      user: userA,
      totalPlays: chartA.totalPlays,
      uniqueArtists: chartA.totalItems,
      topArtist: artistsA[0] ?? null,
      topCover: artistsA[0] ? (coverByArtist.get(artistKey(artistsA[0].name)) ?? null) : null,
    },
    b: {
      user: userB,
      totalPlays: chartB.totalPlays,
      uniqueArtists: chartB.totalItems,
      topArtist: artistsB[0] ?? null,
      topCover: artistsB[0] ? (coverByArtist.get(artistKey(artistsB[0].name)) ?? null) : null,
    },
    result,
    swapCovers: {
      fromAtoB: result.swap.fromAtoB ? (coverByArtist.get(artistKey(result.swap.fromAtoB.name)) ?? null) : null,
      fromBtoA: result.swap.fromBtoA ? (coverByArtist.get(artistKey(result.swap.fromBtoA.name)) ?? null) : null,
    },
  };
}
