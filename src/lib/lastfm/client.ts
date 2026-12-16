// Único lugar do projeto que conhece a chave do Last.fm e faz chamadas a ele.
// "server-only" faz o build falhar se este arquivo for importado por código do navegador.
import "server-only";

import { cacheLife } from "next/cache";
import { computeCheckedGenres, looksLikeGenre, mapWithLimit, type Genre } from "@/lib/genres";
import vitrine from "@/data/vitrine.json";
import { parseShowcase } from "@/lib/showcase";
import { rankTrendingAlbums, type TrendingCover } from "@/lib/trending";
import { LastfmError, mapLastfmError } from "./errors";
import {
  countChartItems,
  normalizeAlbumSearch,
  getLastfmErrorNumber,
  normalizeAlbumCover,
  normalizeAlbumTrackCount,
  normalizeArtistStats,
  normalizeAlbumUserInfo,
  normalizeArtistUserInfo,
  normalizeTrackUserInfo,
  normalizeTrackCover,
  normalizeTrackDuration,
  normalizeTrackAlbum,
  normalizeChartTracks,
  normalizeArtistTags,
  normalizeTagInfo,
  artistAlbumMatch,
  normalizeArtistTopCover,
  normalizeChart,
  sumChartPlays,
  normalizeRecentTotal,
  normalizeScrobblePage,
  normalizeRecentTracks,
  normalizeTop,
  normalizeUserInfo,
} from "./normalize";
import {
  albumTrackPlays,
  itemsOfArtist,
  PROFILE_ALBUM_LOOKUPS,
  PROFILE_ALBUMS,
  PROFILE_MORE_TRACKS,
  PROFILE_SIMILAR,
  PROFILE_TOP_LIMIT,
  PROFILE_TRACKS,
  profileTags,
  sameArtist,
  sameTrack,
  standingOf,
} from "@/lib/artist-profile";
import { getDeezerAlbumTracks } from "@/lib/deezer-client";
import { STANDING_PERIODS } from "./types";
import type {
  AlbumProfile,
  AlbumSearchItem,
  AlbumTracks,
  ArtistFavorites,
  ArtistProfile,
  ArtistStanding,
  ArtistTagsResponse,
  ChartResponse,
  ErrorCode,
  Period,
  ProfileStandings,
  RecentTracksResponse,
  ScrobblePage,
  StandingPeriod,
  TopAlbum,
  TopArtist,
  TopItem,
  TopResponse,
  TopTrack,
  TopType,
  TrackProfile,
  TrackStandings,
  UserInfo,
} from "./types";

const API_URL = "https://ws.audioscrobbler.com/2.0/";
const USER_AGENT = "sulco/0.1 (projeto não comercial)";
const TIMEOUT_MS = 8000;

/** Métodos de leitura permitidos (docs/LASTFM.md). Qualquer outro é recusado. */
const ALLOWED_METHODS = [
  "user.getInfo",
  "user.getTopArtists",
  "user.getTopAlbums",
  "user.getTopTracks",
  "user.getRecentTracks",
  "artist.getInfo",
  "artist.getTopTags",
  "artist.getTopAlbums",
  "tag.getInfo",
  "user.getWeeklyArtistChart",
  "user.getWeeklyAlbumChart",
  "user.getWeeklyTrackChart",
  "album.getInfo",
  "track.getInfo",
  "chart.getTopTracks",
  "album.search",
] as const;
type Method = (typeof ALLOWED_METHODS)[number];

/** O que a função com cache devolve: o JSON cru ou o nosso código de erro. */
type RawResult = { ok: true; body: unknown } | { ok: false; code: ErrorCode; retry?: boolean };

const RETRY_DELAY_MS = 500;
/** Erros do Last.fm que costumam ser passageiros: 8 (operation failed), 11 e 16 (fora do ar). */
const TRANSIENT_ERRORS = new Set([8, 11, 16]);

/**
 * Por quanto tempo guardar cada tipo de resposta (docs/LASTFM.md):
 * - live: últimas faixas ("Tocadas recentemente"), 1 min "fresco", expira em 2 min;
 * - short: dados do usuário, 10 min "fresco", expira em 30 min;
 * - hour: tops de sempre do usuário nas fichas (mudam devagar e são grandes): 1 h, expira em 2 h;
 * - day: scrobbles de intervalo encerrado: 1 dia "fresco", expira em 7;
 * - week: tags de artista, mudam pouco: 7 dias "fresco", expira em 14;
 * - month: capas de álbum, quase nunca mudam: 30 dias "fresco", expira em 60.
 */
const CACHE_PROFILES = {
  live: { revalidate: 60, expire: 120 },
  short: { revalidate: 600, expire: 1800 },
  hour: { revalidate: 3600, expire: 7200 },
  day: { revalidate: 86_400, expire: 604_800 },
  week: { revalidate: 604_800, expire: 1_209_600 },
  month: { revalidate: 2_592_000, expire: 5_184_000 },
} as const;
type CacheProfile = keyof typeof CACHE_PROFILES;

/**
 * Métodos que não dependem de quem pede (artista, álbum, música, tag): o mesmo resultado serve a
 * todo mundo. Ficam no cache compartilhado entre os servidores ("use cache: remote"), para o 2º
 * visitante com a Madonna no top não buscar de novo no Last.fm. Onde não houver cache remoto,
 * o Next usa o cache em memória, como os outros.
 */
const SHARED_METHODS: ReadonlySet<Method> = new Set<Method>([
  "artist.getInfo",
  "artist.getTopTags",
  "artist.getTopAlbums",
  "tag.getInfo",
  "album.getInfo",
  "track.getInfo",
  "chart.getTopTracks",
  "album.search",
]);

/** Esperas antes de tentar de novo quando o Last.fm pede calma (erro 29), com um pouco de sorteio. */
const RATE_LIMIT_WAITS_MS = [1200, 2800];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Faz a chamada, com nova tentativa para erros passageiros e para "muitas consultas" (erro 29),
 * espaçando os pedidos em vez de desistir na primeira.
 */
async function fetchLastfmWithRetry(method: Method, params: Record<string, string>): Promise<RawResult> {
  let result = await fetchLastfm(method, params);
  if (!result.ok && result.retry) {
    // Erros temporários (ex.: 8 "operation failed") costumam passar na segunda tentativa.
    await sleep(RETRY_DELAY_MS);
    result = await fetchLastfm(method, params);
  }
  for (const wait of RATE_LIMIT_WAITS_MS) {
    if (result.ok || result.code !== "RATE_LIMITED") break;
    await sleep(wait + Math.random() * wait * 0.5);
    result = await fetchLastfm(method, params);
  }
  return result;
}

/**
 * Sucesso fica em cache pelo perfil escolhido. Erro fica só alguns segundos:
 * o bastante para não martelar o Last.fm, curto para o botão "Tentar de novo" funcionar.
 */
function applyCacheLife(result: RawResult, cache: CacheProfile) {
  if (result.ok) cacheLife(CACHE_PROFILES[cache]);
  else cacheLife({ revalidate: 5, expire: 15 });
}

/**
 * Faz a chamada e guarda o resultado em cache (por método + parâmetros), em memória.
 * Erros viram valor de retorno (e não exceção) para atravessar o cache sem perder o código.
 */
async function fetchLastfmCached(
  method: Method,
  params: Record<string, string>,
  cache: CacheProfile,
): Promise<RawResult> {
  "use cache";

  const result = await fetchLastfmWithRetry(method, params);
  applyCacheLife(result, cache);
  return result;
}

/** Igual a `fetchLastfmCached`, no cache compartilhado entre servidores (métodos de SHARED_METHODS). */
async function fetchLastfmShared(
  method: Method,
  params: Record<string, string>,
  cache: CacheProfile,
): Promise<RawResult> {
  "use cache: remote";

  const result = await fetchLastfmWithRetry(method, params);
  applyCacheLife(result, cache);
  return result;
}

async function fetchLastfm(method: Method, params: Record<string, string>): Promise<RawResult> {
  const apiKey = process.env.LASTFM_API_KEY;
  if (!apiKey) {
    console.error("[lastfm] LASTFM_API_KEY não configurada");
    return { ok: false, code: "LASTFM_DOWN" };
  }

  const url = new URL(API_URL);
  url.search = new URLSearchParams({ ...params, method, api_key: apiKey, format: "json" }).toString();

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    console.error(`[lastfm] ${method}: sem resposta (rede ou tempo esgotado)`);
    return { ok: false, code: "LASTFM_DOWN" };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    console.error(`[lastfm] ${method}: resposta não é JSON (HTTP ${response.status})`);
    return { ok: false, code: "LASTFM_DOWN" };
  }

  // Conferir o campo `error` no JSON, sem confiar só no status HTTP.
  const errorNumber = getLastfmErrorNumber(body);
  if (errorNumber !== null) {
    if (errorNumber === 10 || errorNumber === 26) {
      console.error(`[lastfm] ${method}: chave inválida ou suspensa (erro ${errorNumber})`);
    } else if (errorNumber !== 6) {
      console.error(`[lastfm] ${method}: erro ${errorNumber}`);
    }
    return {
      ok: false,
      code: mapLastfmError(errorNumber),
      retry: TRANSIENT_ERRORS.has(errorNumber),
    };
  }

  if (!response.ok) {
    console.error(`[lastfm] ${method}: HTTP ${response.status}`);
    return { ok: false, code: "LASTFM_DOWN" };
  }

  return { ok: true, body };
}

/** Chama um método permitido e devolve o JSON cru; lança LastfmError em caso de erro. */
async function callLastfm(
  method: Method,
  params: Record<string, string>,
  cache: CacheProfile = "short",
): Promise<unknown> {
  if (!(ALLOWED_METHODS as readonly string[]).includes(method)) {
    throw new LastfmError("BAD_REQUEST", "Método não permitido.");
  }
  // Pedido com usuário (ex.: artist.getInfo com os plays da pessoa) não vai para o cache dividido.
  const result = SHARED_METHODS.has(method) && !("username" in params)
    ? await fetchLastfmShared(method, params, cache)
    : await fetchLastfmCached(method, params, cache);
  if (!result.ok) throw new LastfmError(result.code);
  return result.body;
}

export async function getUserInfo(username: string): Promise<UserInfo> {
  const raw = await callLastfm("user.getInfo", { user: username });
  return normalizeUserInfo(raw);
}

const TOP_METHODS: Record<TopType, Method> = {
  artists: "user.getTopArtists",
  albums: "user.getTopAlbums",
  tracks: "user.getTopTracks",
};

export async function getTop(
  username: string,
  type: TopType,
  period: Period,
  limit: number,
): Promise<TopResponse> {
  const raw = await callLastfm(TOP_METHODS[type], {
    user: username,
    period,
    limit: String(limit),
  });
  const { total, items } = normalizeTop(type, raw);
  // O Last.fm às vezes devolve mais itens que o limit pedido; cortamos aqui.
  return { user: username, type, period, total, items: items.slice(0, limit) };
}

/**
 * Total de scrobbles entre `from` e `to` (timestamps UNIX em segundos).
 * Uma chamada só: pede 1 faixa e lê o total que vem junto.
 */
export async function getScrobbleTotal(username: string, from: number, to: number): Promise<number> {
  const raw = await callLastfm("user.getRecentTracks", {
    user: username,
    from: String(from),
    to: String(to),
    limit: "1",
  });
  return normalizeRecentTotal(raw);
}

/**
 * Tags de um artista (cache de 7 dias). Artista que o Last.fm não conhece
 * (erro 6, que viraria USER_NOT_FOUND) devolve lista vazia em vez de erro.
 */
export async function getArtistTags(artist: string): Promise<ArtistTagsResponse> {
  try {
    const raw = await callLastfm("artist.getTopTags", { artist }, "week");
    return normalizeArtistTags(raw, artist);
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") return { artist, tags: [] };
    throw err;
  }
}

/**
 * A tag parece gênero (`tag.getInfo`: tem descrição ou é muito usada)? Cache de 30 dias,
 * compartilhado entre todos os usuários; só as tags que chegam ao top passam por aqui.
 * Se o Last.fm falhar, a tag fica (melhor um gênero estranho do que sumir com todos).
 */
export async function isGenreTag(tag: string): Promise<boolean> {
  try {
    return looksLikeGenre(normalizeTagInfo(await callLastfm("tag.getInfo", { tag: tag.toLowerCase() }, "month")));
  } catch (err) {
    return !(err instanceof LastfmError && err.code === "USER_NOT_FOUND");
  }
}

/** Máximo de buscas de tags ao mesmo tempo (regra do projeto: 3 a 4). */
const TAGS_CONCURRENCY = 3;

/**
 * Top de gêneros dos artistas dados (SPEC, "Gêneros"). Nunca lança erro:
 * artista cujas tags falharem só fica de fora; se falharem todos, devolve null.
 */
export async function getTopGenres(
  artists: { name: string; playcount: number }[],
): Promise<Genre[] | null> {
  const tags = await mapWithLimit(artists, TAGS_CONCURRENCY, async (artist) => {
    try {
      return (await getArtistTags(artist.name)).tags;
    } catch {
      return null;
    }
  });
  if (artists.length > 0 && tags.every((t) => t === null)) return null;
  return computeCheckedGenres(
    artists.map((a, i) => ({ ...a, tags: tags[i] ?? [] })),
    isGenreTag,
  );
}

/** Quantas faixas mostrar em "Tocadas recentemente". */
export const RECENT_LIMIT = 20;

/**
 * Últimas faixas da pessoa, com a que está tocando agora (se houver).
 * 1 chamada, guardada 1 minuto: o bastante para não repetir a consulta a cada visita.
 */
export async function getRecentTracks(username: string): Promise<RecentTracksResponse> {
  const raw = await callLastfm(
    "user.getRecentTracks",
    { user: username, limit: String(RECENT_LIMIT) },
    "live",
  );
  return { user: username, tracks: normalizeRecentTracks(raw, RECENT_LIMIT) };
}

/** Scrobbles por página (máximo documentado do `user.getRecentTracks`). */
const SCROBBLES_PER_PAGE = 200;

/**
 * Intervalo já encerrado? Damos 1 dia de folga porque scrobbles atrasados
 * (de aparelho que estava offline) ainda podem chegar logo depois.
 */
export function isClosedRange(to: number, nowSeconds: number): boolean {
  return to < nowSeconds - 86_400;
}

/** Uma página de scrobbles entre `from` e `to`. Intervalo encerrado fica 1 dia em cache. */
export async function getScrobblePage(
  username: string,
  from: number,
  to: number,
  page: number,
): Promise<ScrobblePage> {
  const closed = isClosedRange(to, Date.now() / 1000);
  const raw = await callLastfm(
    "user.getRecentTracks",
    {
      user: username,
      from: String(from),
      to: String(to),
      limit: String(SCROBBLES_PER_PAGE),
      page: String(page),
    },
    closed ? "day" : "short",
  );
  return normalizeScrobblePage(raw);
}

const CHART_METHODS: Record<TopType, Method> = {
  artists: "user.getWeeklyArtistChart",
  albums: "user.getWeeklyAlbumChart",
  tracks: "user.getWeeklyTrackChart",
};

/** Itens devolvidos por gráfico (o bastante para lineup, grade 5x5, listas e gêneros). */
const CHART_LIMIT = 50;

/**
 * Tops de um intervalo qualquer, numa chamada só. Usa os gráficos "semanais" do Last.fm
 * com `from`/`to` livres (não documentado, mas testado: a soma bate com o total de
 * scrobbles; ver docs/LASTFM.md). Intervalo encerrado fica 1 dia em cache.
 */
export async function getChart(
  username: string,
  type: TopType,
  from: number,
  to: number,
  limit = CHART_LIMIT,
): Promise<ChartResponse> {
  const closed = isClosedRange(to, Date.now() / 1000);
  const raw = await callLastfm(
    CHART_METHODS[type],
    { user: username, from: String(from), to: String(to) },
    closed ? "day" : "short",
  );
  return {
    type,
    from,
    to,
    items: normalizeChart(type, raw, limit),
    totalPlays: sumChartPlays(type, raw),
    totalItems: countChartItems(type, raw),
  };
}

/**
 * Capa e contagem de faixas de um álbum (`album.getInfo`), com cache de 30 dias.
 * Álbum que o Last.fm não conhece (erro 6) devolve tudo null em vez de erro.
 */
export async function getAlbumInfo(
  artist: string,
  album: string,
): Promise<{ imageUrl: string | null; trackCount: number | null }> {
  try {
    const raw = await callLastfm("album.getInfo", { artist, album, autocorrect: "1" }, "month");
    return {
      imageUrl: normalizeAlbumCover(raw),
      trackCount: normalizeAlbumTrackCount(raw),
    };
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") {
      return { imageUrl: null, trackCount: null };
    }
    throw err;
  }
}

/** Quantos resultados pedir ao Last.fm: sobra para tirar as repetições e ainda mostrar 12. */
const SEARCH_FETCH = 30;
export const SEARCH_RESULTS = 12;

/**
 * Busca de discos do Caixote (`album.search`, acha pelo nome do disco e do artista), já sem as
 * repetições. Não depende de quem pede: 1 dia no cache dividido entre os servidores.
 */
export async function searchAlbums(query: string): Promise<AlbumSearchItem[]> {
  const raw = await callLastfm("album.search", { album: query, limit: String(SEARCH_FETCH) }, "day");
  return normalizeAlbumSearch(raw, SEARCH_RESULTS);
}

/** Capa de um álbum (`album.getInfo`), reaproveitando o mesmo cache de 30 dias. */
export async function getAlbumCover(artist: string, album: string): Promise<string | null> {
  return (await getAlbumInfo(artist, album)).imageUrl;
}

/**
 * Alcance global de um artista (`artist.getInfo`: ouvintes e plays no Last.fm),
 * com cache de 30 dias compartilhado entre todos os usuários.
 */
export async function getArtistStats(
  artist: string,
): Promise<ReturnType<typeof normalizeArtistStats>> {
  try {
    const raw = await callLastfm("artist.getInfo", { artist, autocorrect: "1" }, "month");
    return normalizeArtistStats(raw);
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") {
      return { listeners: null, playcount: null, country: null };
    }
    throw err;
  }
}

// ---------- fichas (artista, música, álbum) ----------

/** Fila de no máximo `max` chamadas ao mesmo tempo para uma ficha (regra do projeto: 3 a 4). */
function createLimiter(max: number) {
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
type Limiter = ReturnType<typeof createLimiter>;

/**
 * Quantas páginas de 1.000 ler de cada top. O Last.fm entrega no máximo 1.000 itens por página:
 * quem tem 15 mil músicas diferentes tem 16 páginas. 5 páginas de músicas cobrem tudo o que a
 * pessoa ouviu umas 5 vezes ou mais; o que fica de fora é perguntado um a um quando precisa.
 */
const PROFILE_PAGES: Record<TopType, number> = { tracks: 5, albums: 2, artists: 3 };
/**
 * Até onde ler o top de músicas de sempre (20 mil músicas) quando as faixas de um álbum não estão
 * na 1ª página nem a pergunta uma a uma fechou a soma. As páginas ficam 1 hora em cache.
 */
const ALBUM_TRACK_PAGES = 20;

type PeriodList<T> = { period: StandingPeriod; items: T[]; complete: boolean };

/** Só o que as fichas usam de cada item (sem o link do Last.fm): bem menos memória no cache. */
function slimItem(item: TopItem): TopItem {
  const base = { rank: item.rank, name: item.name, playcount: item.playcount, url: "" };
  if (!("artist" in item)) return base;
  const image = "imageUrl" in item && item.imageUrl ? { imageUrl: item.imageUrl } : {};
  return { ...base, artist: item.artist, ...image } as TopItem;
}

type SlimList = { ok: true; total: number; items: TopItem[] } | { ok: false; code: ErrorCode };

/**
 * Uma página do top da pessoa já reduzida, guardada assim no cache do servidor. A resposta crua
 * de uma página de 1.000 tem ~800 KB (links e 4 tamanhos de imagem por item); reduzida, uns
 * 100 KB. O cache em memória tem 50 MB por servidor: guardando cru, poucas fichas de quem ouve
 * muito empurravam para fora o cache de todo mundo (e o site voltava a pedir ao Last.fm).
 */
async function fetchTopPageSlim(type: TopType, params: Record<string, string>, cache: CacheProfile): Promise<SlimList> {
  "use cache";

  const result = await fetchLastfmWithRetry(TOP_METHODS[type], params);
  applyCacheLife(result, cache);
  if (!result.ok) return { ok: false, code: result.code };
  const top = normalizeTop(type, result.body);
  return { ok: true, total: top.total, items: top.items.map(slimItem) };
}

/** O gráfico do mês anterior inteiro, reduzido do mesmo jeito (pode ter milhares de músicas). */
async function fetchChartSlim(type: TopType, params: Record<string, string>, cache: CacheProfile): Promise<SlimList> {
  "use cache";

  const result = await fetchLastfmWithRetry(CHART_METHODS[type], params);
  applyCacheLife(result, cache);
  if (!result.ok) return { ok: false, code: result.code };
  return {
    ok: true,
    total: countChartItems(type, result.body),
    items: normalizeChart(type, result.body, Number.MAX_SAFE_INTEGER).map(slimItem),
  };
}

function slimOrThrow(list: SlimList): { total: number; items: TopItem[] } {
  if (!list.ok) throw new LastfmError(list.code);
  return list;
}

/**
 * Página curta lida antes das de 1.000 quando a ficha só procura um item (a posição do artista,
 * da música ou do álbum): 200 itens vêm em ~0,5 s e ~160 KB, contra ~2,5 s e ~800 KB de uma
 * página de 1.000. Quem a pessoa abre na Visão geral quase sempre está aqui.
 */
const PROFILE_PROBE_LIMIT = 200;

type ListOptions<T> = {
  /** Até quantas páginas de 1.000 ler (padrão: PROFILE_PAGES do tipo). */
  maxPages?: number;
  /** Já achou o que precisava nestes itens (em ordem de plays): não lê as próximas páginas. */
  enough?: (items: T[]) => boolean;
  /** Ler antes a página curta (PROFILE_PROBE_LIMIT) e parar nela se `enough` for verdade. */
  probe?: boolean;
};

/**
 * Top de artistas, músicas ou álbuns de um período da tabela "Ao longo do tempo", lendo até
 * `maxPages` páginas (a 1ª diz quantas são), e se a lista ficou completa. Com `enough`, para
 * assim que achar o que precisa (a lista volta incompleta). O mês anterior vem do gráfico (uma
 * chamada só, lista inteira). Falha devolve null: a parte fica vazia na ficha.
 */
async function userPeriodList<T extends TopItem>(
  gate: Limiter,
  username: string,
  type: TopType,
  period: StandingPeriod,
  lastMonth: { from: number; to: number } | null,
  { maxPages = PROFILE_PAGES[type], enough, probe = false }: ListOptions<T> = {},
): Promise<PeriodList<T> | null> {
  try {
    if (period === "lastMonth") {
      if (!lastMonth) return null;
      const closed = isClosedRange(lastMonth.to, Date.now() / 1000);
      const chart = slimOrThrow(
        await gate(() =>
          fetchChartSlim(type, { user: username, from: String(lastMonth.from), to: String(lastMonth.to) }, closed ? "day" : "short"),
        ),
      );
      return { period, items: chart.items as T[], complete: chart.items.length >= chart.total };
    }
    const page = async (n: number, limit = PROFILE_TOP_LIMIT) =>
      slimOrThrow(
        await gate(() =>
          fetchTopPageSlim(
            type,
            { user: username, period, limit: String(limit), page: String(n) },
            period === "overall" ? "hour" : "short",
          ),
        ),
      );
    if (probe && enough) {
      const short = await page(1, PROFILE_PROBE_LIMIT);
      const items = short.items as T[];
      const complete = items.length >= short.total;
      if (complete || enough(items)) return { period, items, complete };
    }
    const first = await page(1);
    const total = first.total;
    if (enough?.(first.items as T[])) {
      return { period, items: first.items as T[], complete: first.items.length >= total };
    }
    const pages = Math.min(Math.ceil(total / PROFILE_TOP_LIMIT), maxPages);
    const items = [...first.items] as T[];
    // Com `enough`, lê de PROFILE_CONCURRENCY em PROFILE_CONCURRENCY páginas e para quando achar.
    const step = enough ? PROFILE_CONCURRENCY : Math.max(pages - 1, 1);
    for (let start = 2; start <= pages; start += step) {
      const batch = Array.from({ length: Math.min(step, pages - start + 1) }, (_, i) => page(start + i));
      for (const got of await Promise.all(batch)) items.push(...(got.items as T[]));
      if (enough?.(items)) break;
    }
    return { period, items, complete: items.length >= total };
  } catch {
    return null;
  }
}

/**
 * A lista ou um erro: numa ficha, lista que não veio não pode virar "nenhuma" (a pessoa veria
 * números errados). A parte da ficha sai como erro, com "Tentar de novo" na tela.
 */
function required<T>(list: T | null): T {
  if (list === null) throw new LastfmError("LASTFM_DOWN");
  return list;
}

/** Plays e posição em cada linha da tabela, a partir das listas dos 5 períodos. */
function standingsFrom<T extends TopItem>(
  lists: (PeriodList<T> | null)[],
  isThis: (item: T) => boolean,
  userPlays: number | null,
): ArtistStanding[] {
  const standings = lists
    .map(required)
    .map((l) => ({ period: l.period, ...standingOf(l.items, l.complete, isThis) }));
  // "Sempre" fora das páginas lidas: os plays vêm da ficha do Last.fm (a posição fica sem saber).
  const overall = standings.find((x) => x.period === "overall");
  if (overall && overall.plays === null) overall.plays = userPlays;
  return standings;
}

/**
 * As listas dos 5 períodos para achar um item (`isThis`): cada uma começa pela página curta e só
 * lê as de 1.000 se ele não estiver nela. `enough` pede mais de uma lista (ex.: mais músicas do
 * mesmo artista na de sempre).
 */
const periodLists = <T extends TopItem>(
  gate: Limiter,
  username: string,
  type: TopType,
  lastMonth: { from: number; to: number } | null,
  isThis: (item: T) => boolean,
  enough: (items: T[], period: StandingPeriod) => boolean = (items) => items.some(isThis),
) =>
  Promise.all(
    // Sem o mês anterior (from/to) a linha dele fica de fora, em vez de virar erro.
    STANDING_PERIODS.filter((period) => period !== "lastMonth" || lastMonth !== null).map((period) =>
      userPeriodList<T>(gate, username, type, period, lastMonth, { probe: true, enough: (items) => enough(items, period) }),
    ),
  );

/** Quantas chamadas ao Last.fm uma ficha faz ao mesmo tempo (regra do projeto: 3 a 4). */
const PROFILE_CONCURRENCY = 4;

/**
 * Já tem as favoritas do artista nesta parte do top (em ordem de plays): `max` itens dele, ou
 * os plays dos itens achados já somam tudo o que a pessoa ouviu dele (não sobra nenhum).
 */
function enoughOfArtist<T extends { artist: string; playcount: number }>(
  names: readonly string[],
  max: number,
  userPlays: number | null,
) {
  return (items: T[]) => {
    const found = itemsOfArtist(items, names, max);
    if (found.length >= max) return true;
    return userPlays !== null && found.reduce((n, item) => n + item.playcount, 0) >= userPlays;
  };
}

/**
 * Ficha de um artista para um usuário, em partes: `profile` (plays desde sempre, alcance, tags e
 * parecidos, uma chamada só), `standings` (posição em cada período) e `favorites` (as músicas e
 * álbuns dele no top de sempre da pessoa, que pode levar mais: páginas de 1.000). A rota manda
 * cada parte assim que fica pronta.
 * As listas param assim que acham o artista (e as favoritas dele): para quem está no topo,
 * bastam páginas curtas e uma de 1.000. Quem a pessoa nunca ouviu não lê lista nenhuma.
 * Tudo passa pela mesma fila; as listas da tabela entram primeiro.
 */
export async function getArtistProfile(
  username: string,
  artist: string,
  lastMonth: { from: number; to: number } | null,
): Promise<{ profile: ArtistProfile; standings: Promise<ProfileStandings>; favorites: Promise<ArtistFavorites> }> {
  const gate = createLimiter(PROFILE_CONCURRENCY);
  const info = normalizeArtistUserInfo(
    await gate(() => callLastfm("artist.getInfo", { artist, username, autocorrect: "1" })),
  );
  const names = [artist, info.name];
  const isThis = (a: TopArtist) => sameArtist(names)(a.name);
  const base = {
    artist: info.name || artist,
    userPlays: info.userPlays,
    listeners: info.listeners,
    globalPlays: info.globalPlays,
    tags: profileTags(info.tags, names),
    similar: info.similar.slice(0, PROFILE_SIMILAR),
  };
  // Nunca ouviu (ex.: um "Parecido"): 0 em todos os períodos, sem favoritas.
  if (info.userPlays === 0) {
    return {
      profile: base,
      standings: Promise.resolve({ standings: STANDING_PERIODS.map((period) => ({ period, plays: 0, rank: null })) }),
      favorites: Promise.resolve({ period: "overall", tracks: [], albums: [] }),
    };
  }
  const standings = periodLists<TopArtist>(gate, username, "artists", lastMonth, isThis).then(
    (lists): ProfileStandings => ({ standings: standingsFrom(lists, isThis, info.userPlays) }),
  );
  // Lista que falhar faz a parte falhar (vira null na rota e erro na tela).
  const favorites = Promise.all([
    userPeriodList<TopTrack>(gate, username, "tracks", "overall", null, {
      enough: enoughOfArtist(names, PROFILE_TRACKS, info.userPlays),
    }),
    userPeriodList<TopAlbum>(gate, username, "albums", "overall", null, {
      enough: enoughOfArtist(names, PROFILE_ALBUMS, info.userPlays),
    }),
  ]).then(([tracks, albums]): ArtistFavorites => ({
    period: "overall",
    tracks: itemsOfArtist(required(tracks).items, names, PROFILE_TRACKS).map((t) => ({ name: t.name, plays: t.playcount })),
    albums: itemsOfArtist(required(albums).items, names, PROFILE_ALBUMS).map((a) => ({
      name: a.name,
      plays: a.playcount,
      imageUrl: a.imageUrl ?? null,
    })),
  }));
  return { profile: base, standings, favorites };
}

/**
 * Ficha de uma música para um usuário, em partes: `profile` (plays desde sempre, alcance, duração
 * e álbum, uma chamada só) e `standings` (posição em cada período no top de músicas e as outras
 * músicas do mesmo artista no top de sempre). A rota manda cada parte assim que fica pronta.
 */
export async function getTrackProfile(
  username: string,
  artist: string,
  track: string,
  lastMonth: { from: number; to: number } | null,
): Promise<{ profile: TrackProfile; standings: Promise<TrackStandings> }> {
  const gate = createLimiter(PROFILE_CONCURRENCY);
  const raw = await gate(() => callLastfm("track.getInfo", { artist, track, username, autocorrect: "1" }));
  const info = normalizeTrackUserInfo(raw);
  const artists = [artist, info.artist];
  const isThis = sameTrack([track, info.name], artists);
  const profile: TrackProfile = {
    track: info.name || track,
    artist: info.artist || artist,
    album: normalizeTrackAlbum(raw)?.title ?? null,
    userPlays: info.userPlays,
    listeners: info.listeners,
    globalPlays: info.globalPlays,
    durationSec: normalizeTrackDuration(raw),
    tags: profileTags(info.tags, artists),
  };
  // Na lista de sempre, além da música, as outras do artista para "Mais de {artista}".
  const standings = periodLists<TopTrack>(gate, username, "tracks", lastMonth, isThis, (items, period) =>
    items.some(isThis) &&
    (period !== "overall" || itemsOfArtist(items, artists, PROFILE_TRACKS + 1).length > PROFILE_MORE_TRACKS),
  ).then((lists): TrackStandings => {
    const standings = standingsFrom(lists, isThis, info.userPlays);
    const overall = lists.find((l) => l?.period === "overall");
    return {
      standings,
      moreByArtist: itemsOfArtist(overall?.items ?? [], artists, PROFILE_TRACKS + 1)
        .filter((t) => !isThis(t))
        .slice(0, PROFILE_MORE_TRACKS)
        .map((t) => ({ name: t.name, plays: t.playcount })),
    };
  });
  return { profile, standings };
}

/** Músicas e álbuns de um artista que a pessoa mais ouviu num período. */
export async function getArtistFavorites(
  username: string,
  artist: string,
  period: StandingPeriod,
  lastMonth: { from: number; to: number } | null,
): Promise<ArtistFavorites> {
  const gate = createLimiter(PROFILE_CONCURRENCY);
  const [tracks, albums] = await Promise.all([
    userPeriodList<TopTrack>(gate, username, "tracks", period, lastMonth, {
      enough: enoughOfArtist([artist], PROFILE_TRACKS, null),
    }),
    userPeriodList<TopAlbum>(gate, username, "albums", period, lastMonth, {
      enough: enoughOfArtist([artist], PROFILE_ALBUMS, null),
    }),
  ]);
  return {
    period,
    tracks: itemsOfArtist(required(tracks).items, [artist], PROFILE_TRACKS).map((t) => ({ name: t.name, plays: t.playcount })),
    albums: itemsOfArtist(required(albums).items, [artist], PROFILE_ALBUMS).map((a) => ({
      name: a.name,
      plays: a.playcount,
      imageUrl: a.imageUrl ?? null,
    })),
  };
}

/** Dados do álbum (`album.getInfo`) com a lista de faixas do Last.fm, que pode vir vazia. */
async function albumInfo(gate: Limiter, username: string, artist: string, album: string) {
  const info = normalizeAlbumUserInfo(
    await gate(() => callLastfm("album.getInfo", { artist, album, username, autocorrect: "1" })),
  );
  return { info, who: info.artist || artist, name: info.name || album };
}

type AlbumTrackList = { name: string; durationSec: number | null }[];
type TracksWithPlays = { tracks: AlbumTrackList; plays: (number | null)[] };

const sumPlays = (plays: (number | null)[]) => plays.reduce<number>((n, p) => n + (p ?? 0), 0);

/**
 * Faixas do disco com os plays de cada uma num período. A lista vem do Last.fm, mas às vezes
 * ela não bate com o que a pessoa ouviu: o `album.getInfo` do *reputation* traz uma edição
 * chinesa ("Delicate 易碎", 12 faixas em vez de 15). Então, se a lista do Last.fm não achar
 * tudo, a da Deezer é tentada também e fica a que achar mais plays (empate: a do Last.fm).
 * Sem lista no Last.fm (lançamentos recentes), vai direto para a da Deezer.
 * A leitura funda do histórico (`deep`) só acontece depois, com a lista escolhida.
 */
async function albumTracksWithPlays(
  gate: Limiter,
  username: string,
  artists: string[],
  who: string,
  albumName: string,
  lastfmTracks: AlbumTrackList,
  period: StandingPeriod,
  lastMonth: { from: number; to: number } | null,
  userPlays: number | null = null,
): Promise<TracksWithPlays & { done: boolean }> {
  const run = (tracks: AlbumTrackList, deep: boolean) =>
    albumTrackPlaysIn(gate, username, artists, who, tracks, period, lastMonth, userPlays, deep).then((r) => ({
      tracks,
      ...r,
    }));
  const deezer = () => getDeezerAlbumTracks(who, albumName).catch((): AlbumTrackList => []);
  if (lastfmTracks.length === 0) return run(await deezer(), true);

  const mine = await run(lastfmTracks, false);
  if (mine.done) return mine;
  const other = await deezer();
  const theirs = other.length > 0 ? await run(other, false) : null;
  const best = theirs && sumPlays(theirs.plays) > sumPlays(mine.plays) ? theirs : mine;
  if (best.done || period !== "overall") return best;
  return run(best.tracks, true);
}

/**
 * Plays de cada faixa do disco num período, achados no top de músicas daquele período (com os
 * nomes escritos de outro jeito também, `albumTrackPlays`), parando de ler assim que acha todas.
 * Em "Sempre", `userPlays` (plays do álbum) diz quando já achou tudo: as faixas achadas somam
 * os plays do álbum, e as que faltam são 0. A ordem é a mais barata primeiro:
 * 1. a 1ª página de 1.000 do top de sempre (quase sempre já está em cache);
 * 2. as faixas que faltam, uma a uma no track.getInfo (rápido; só vale se a soma fechar, porque
 *    o histórico pode ter o nome de outro jeito, como "Heaven Baby (feat. ZAYN)");
 * 3. só então (com `deep`) o top mais fundo (até ALBUM_TRACK_PAGES), parando quando a soma fecha.
 * `done`: não há mais o que procurar (a soma fechou, a lista acabou ou já leu o fundo).
 * Quem tem 57 mil músicas e 6 plays num disco levava ~24 s lendo 20 páginas; agora, ~3 s.
 */
async function albumTrackPlaysIn(
  gate: Limiter,
  username: string,
  artists: string[],
  who: string,
  albumTracks: { name: string; durationSec: number | null }[],
  period: StandingPeriod,
  lastMonth: { from: number; to: number } | null,
  userPlays: number | null = null,
  deep = true,
): Promise<{ plays: (number | null)[]; done: boolean }> {
  if (albumTracks.length === 0) return { plays: [], done: false };
  const all = (plays: (number | null)[]) => plays.every((p) => p !== null);
  if (period !== "overall") {
    const list = await userPeriodList<TopTrack>(gate, username, "tracks", period, lastMonth, {
      enough: (items) => all(albumTrackPlays(albumTracks, items, artists, false)),
    });
    const got = required(list);
    const plays = albumTrackPlays(albumTracks, got.items, artists, got.complete);
    return { plays, done: got.complete || all(plays) };
  }
  if (userPlays === 0) return { plays: albumTracks.map(() => 0), done: true };

  const closes = (plays: (number | null)[]) => userPlays !== null && sumPlays(plays) >= userPlays;
  const done = (plays: (number | null)[]) => all(plays) || closes(plays);
  const finish = (plays: (number | null)[]) => ({
    plays: closes(plays) ? plays.map((p) => p ?? 0) : plays,
    done: closes(plays),
  });
  const enough = (items: TopTrack[]) => done(albumTrackPlays(albumTracks, items, artists, false));

  const first = required(await userPeriodList<TopTrack>(gate, username, "tracks", "overall", null, { maxPages: 1, enough }));
  const plays = albumTrackPlays(albumTracks, first.items, artists, first.complete);
  if (done(plays) || first.complete) return { ...finish(plays), done: true };

  const missing = plays
    .map((p, i) => (p === null ? i : -1))
    .filter((i) => i >= 0)
    .slice(0, PROFILE_ALBUM_LOOKUPS);
  const looked = await Promise.all(
    missing.map((i) =>
      gate(() => callLastfm("track.getInfo", { artist: who, track: albumTracks[i].name, username, autocorrect: "1" }))
        .then((r) => normalizeTrackUserInfo(r).userPlays)
        .catch(() => null),
    ),
  );
  const withLooked = (base: (number | null)[]) => {
    const out = [...base];
    missing.forEach((i, j) => {
      if (out[i] === null) out[i] = looked[j];
    });
    return out;
  };
  const quick = withLooked(plays);
  if (closes(quick) || userPlays === null || !deep) return finish(quick);

  const deeper = required(
    await userPeriodList<TopTrack>(gate, username, "tracks", "overall", null, {
      maxPages: ALBUM_TRACK_PAGES,
      enough,
    }),
  );
  return { ...finish(withLooked(albumTrackPlays(albumTracks, deeper.items, artists, deeper.complete))), done: true };
}

/**
 * Ficha de um álbum para um usuário, em partes: `profile` (plays desde sempre e alcance, uma
 * chamada só), `standings` (posição em cada período) e `tracks` (as faixas do disco com os
 * plays de sempre de cada uma). A rota manda cada parte assim que fica pronta.
 */
export async function getAlbumProfile(
  username: string,
  artist: string,
  album: string,
  lastMonth: { from: number; to: number } | null,
): Promise<{ profile: AlbumProfile; standings: Promise<ProfileStandings>; tracks: Promise<AlbumTracks> }> {
  const gate = createLimiter(PROFILE_CONCURRENCY);
  const { info, who, name } = await albumInfo(gate, username, artist, album);
  const artists = [artist, info.artist];
  const isThisAlbum = sameTrack([album, info.name], artists);
  // As listas da tabela entram primeiro na fila.
  const standings = periodLists<TopAlbum>(gate, username, "albums", lastMonth, isThisAlbum).then(
    (lists): ProfileStandings => ({ standings: standingsFrom(lists, isThisAlbum, info.userPlays) }),
  );
  // Falha aqui faz a parte "tracks" falhar (erro com "Tentar de novo"), nunca faixas com 0.
  const tracks = albumTracksWithPlays(gate, username, artists, who, name, info.tracks, "overall", null, info.userPlays)
    .then(
      (r): AlbumTracks => ({ period: "overall", tracks: r.tracks.map((t, i) => ({ ...t, plays: r.plays[i] })) }),
    );

  return {
    profile: {
      album: name,
      artist: who,
      imageUrl: info.imageUrl,
      userPlays: info.userPlays,
      listeners: info.listeners,
      globalPlays: info.globalPlays,
      tags: profileTags(info.tags, artists),
    },
    standings,
    tracks,
  };
}

/** Faixas de um álbum com os plays de um período (a escolha de período da ficha do álbum). */
export async function getAlbumTracks(
  username: string,
  artist: string,
  album: string,
  period: StandingPeriod,
  lastMonth: { from: number; to: number } | null,
): Promise<AlbumTracks> {
  const gate = createLimiter(PROFILE_CONCURRENCY);
  const { info, who, name } = await albumInfo(gate, username, artist, album);
  const r = await albumTracksWithPlays(gate, username, [artist, info.artist], who, name, info.tracks, period, lastMonth);
  return { period, tracks: r.tracks.map((t, i) => ({ ...t, plays: r.plays[i] })) };
}

/**
 * O disco da busca que veio sem capa entre os 50 álbuns do artista (`artist.getTopAlbums`), com
 * o nome escrito só com espaço ou pontuação diferente e com capa. O Last.fm cria uma cópia do
 * álbum para cada grafia ("Computaria SoundSystem" × "Computaria Sound System") e só a principal
 * tem capa. Cache de 30 dias; artista desconhecido devolve null.
 */
export async function findArtistAlbum(artist: string, album: string): Promise<{ album: string; imageUrl: string } | null> {
  try {
    const raw = await callLastfm("artist.getTopAlbums", { artist, limit: "50", autocorrect: "1" }, "month");
    return artistAlbumMatch(raw, album);
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") return null;
    throw err;
  }
}

/**
 * "Foto" de um artista quando o período não deu nenhuma capa dele: a capa do álbum mais
 * popular (`artist.getTopAlbums`, os 5 primeiros), com cache de 30 dias. Artista
 * desconhecido (erro 6) devolve null.
 */
export async function getArtistCover(artist: string): Promise<string | null> {
  try {
    const raw = await callLastfm("artist.getTopAlbums", { artist, limit: "5", autocorrect: "1" }, "month");
    return normalizeArtistTopCover(raw);
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") return null;
    throw err;
  }
}

/**
 * Capa do álbum e duração de uma música (`track.getInfo`), para a lista "Músicas" (o top
 * de músicas só traz o placeholder) e a estimativa de minutos do recap. Música desconhecida
 * (o Last.fm às vezes responde erro 6) vira tudo null. Quase nunca muda: cache de 30 dias.
 */
export async function getTrackInfo(
  artist: string,
  track: string,
): Promise<{ imageUrl: string | null; durationSec: number | null; album: { title: string; artist: string } | null }> {
  try {
    const raw = await callLastfm("track.getInfo", { artist, track, autocorrect: "1" }, "month");
    return {
      imageUrl: normalizeTrackCover(raw),
      durationSec: normalizeTrackDuration(raw),
      album: normalizeTrackAlbum(raw),
    };
  } catch (err) {
    if (err instanceof LastfmError && err.code === "USER_NOT_FOUND") {
      return { imageUrl: null, durationSec: null, album: null };
    }
    throw err;
  }
}

/**
 * Capas "álbuns em alta no mundo" para a colagem da página inicial (SPEC, "Início"):
 * top 50 músicas global do Last.fm, o álbum de cada uma (3 por vez) e o ranking de álbuns
 * de src/lib/trending.ts. Guardado 1 dia para o site inteiro (não é por visitante).
 * Nunca lança erro: se o Last.fm falhar, devolve lista vazia por poucos minutos e a página
 * usa as formas abstratas.
 */
export async function getTrendingCovers(): Promise<{ covers: TrendingCover[]; updatedAt: number }> {
  "use cache";
  let covers: TrendingCover[] = [];
  try {
    const tracks = normalizeChartTracks(await callLastfm("chart.getTopTracks", { limit: "50" }, "day"));
    const infos = await mapWithLimit(tracks, TAGS_CONCURRENCY, async (t) => {
      try {
        return await getTrackInfo(t.artist, t.name);
      } catch {
        return null;
      }
    });
    covers = rankTrendingAlbums(
      infos.map((info) => ({
        album: info?.album?.title ?? null,
        albumArtist: info?.album?.artist ?? null,
        imageUrl: info?.imageUrl ?? null,
      })),
    );
  } catch {
    covers = [];
  }
  cacheLife(covers.length > 0 ? CACHE_PROFILES.day : { revalidate: 300, expire: 900 });
  return { covers, updatedAt: Date.now() };
}

/**
 * Capas da vitrine da página inicial: os álbuns escolhidos em src/data/vitrine.json, com a
 * capa de cada um (`album.getInfo`, 3 por vez, cache de 30 dias). Se menos de 4 capas
 * forem achadas, usa os álbuns em alta no mundo. Nunca lança erro.
 */
export async function getShowcaseCovers(): Promise<{
  covers: TrendingCover[];
  /** "vitrine": os escolhidos em vitrine.json; "trending": os em alta (faltou capa da vitrine). */
  source: "vitrine" | "trending";
  /** Legendas escritas em vitrine.json (vazias = usar a padrão de cada língua). */
  captions: { pt: string; en: string; es: string };
  updatedAt: number;
}> {
  "use cache";
  const { caption, captionEn, captionEs, items } = parseShowcase(vitrine);
  const captions = { pt: caption, en: captionEn, es: captionEs };
  const images = await mapWithLimit(items, TAGS_CONCURRENCY, async (it) => {
    try {
      return await getAlbumCover(it.artist, it.album);
    } catch {
      return null;
    }
  });
  const covers = items.flatMap((it, i) => {
    const imageUrl = images[i];
    return imageUrl ? [{ imageUrl, name: it.album, artist: it.artist }] : [];
  });
  if (covers.length >= 4) {
    cacheLife(CACHE_PROFILES.day);
    return { covers, source: "vitrine", captions, updatedAt: Date.now() };
  }
  // Faltou capa (nome errado ou Last.fm fora do ar): mostra os em alta e tenta de novo logo.
  cacheLife({ revalidate: 300, expire: 900 });
  const trending = await getTrendingCovers();
  return { ...trending, source: "trending", captions };
}
