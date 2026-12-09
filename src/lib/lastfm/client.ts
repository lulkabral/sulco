// Único lugar do projeto que conhece a chave do Last.fm e faz chamadas a ele.
// "server-only" faz o build falhar se este arquivo for importado por código do navegador.
import "server-only";

import { cacheLife } from "next/cache";
import { computeCheckedGenres, computeTopGenres, looksLikeGenre, mapWithLimit, type Genre } from "@/lib/genres";
import vitrine from "@/data/vitrine.json";
import { parseShowcase } from "@/lib/showcase";
import { rankTrendingAlbums, type TrendingCover } from "@/lib/trending";
import { LastfmError, mapLastfmError } from "./errors";
import {
  countChartItems,
  getLastfmErrorNumber,
  normalizeAlbumCover,
  normalizeAlbumTrackCount,
  normalizeArtistStats,
  normalizeTrackCover,
  normalizeTrackDuration,
  normalizeTrackAlbum,
  normalizeChartTracks,
  normalizeArtistTags,
  normalizeTagInfo,
  normalizeArtistTopCover,
  normalizeChart,
  sumChartPlays,
  normalizeRecentTotal,
  normalizeScrobblePage,
  normalizeTop,
  normalizeUserInfo,
  normalizeAlbumSearch,
  artistAlbumMatch,
} from "./normalize";
import type {
  AlbumSearchItem,
  ArtistTagsResponse,
  ChartResponse,
  ErrorCode,
  Period,
  ScrobblePage,
  TopResponse,
  TopType,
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
  "album.search",
  "track.getInfo",
  "chart.getTopTracks",
] as const;
type Method = (typeof ALLOWED_METHODS)[number];

/** O que a função com cache devolve: o JSON cru ou o nosso código de erro. */
type RawResult = { ok: true; body: unknown } | { ok: false; code: ErrorCode; retry?: boolean };

const RETRY_DELAY_MS = 500;
/** Erros do Last.fm que costumam ser passageiros: 8 (operation failed), 11 e 16 (fora do ar). */
const TRANSIENT_ERRORS = new Set([8, 11, 16]);

/**
 * Por quanto tempo guardar cada tipo de resposta (docs/LASTFM.md):
 * - short: dados do usuário, 10 min "fresco", expira em 30 min;
 * - day: scrobbles de intervalo encerrado: 1 dia "fresco", expira em 7;
 * - week: tags de artista, mudam pouco: 7 dias "fresco", expira em 14;
 * - month: capas de álbum, quase nunca mudam: 30 dias "fresco", expira em 60.
 */
const CACHE_PROFILES = {
  short: { revalidate: 600, expire: 1800 },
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
  "album.search",
  "track.getInfo",
  "chart.getTopTracks",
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
  const result = SHARED_METHODS.has(method)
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

/**
 * Versão rápida para comparar gêneros com o período anterior: reaproveita o cache de 7 dias
 * das tags dos artistas e ordena em memória sem chamadas extras de `tag.getInfo`.
 */
export async function getQuickTopGenres(
  artists: { name: string; playcount: number }[],
  limit: number,
): Promise<Genre[] | null> {
  const tags = await mapWithLimit(artists, TAGS_CONCURRENCY, async (artist) => {
    try {
      return (await getArtistTags(artist.name)).tags;
    } catch {
      return null;
    }
  });
  if (artists.length > 0 && tags.every((t) => t === null)) return null;
  return computeTopGenres(
    artists.map((a, i) => ({ ...a, tags: tags[i] ?? [] })),
    limit,
  );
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
