// Busca dirigida dos dados novos do Beatback v20 (seção 11), no navegador e só pelas nossas rotas.
// Os gráficos por mês e por semana apontam onde olhar, e só as páginas daquela semana são lidas.
// Teto de chamadas em cada etapa, 3 por vez, cache das rotas, e tudo opcional: se algo falha ou
// não dá certeza, o dado fica null e a cena (ou a frase) é pulada. Nunca um número inventado.

import { mapWithLimit } from "@/lib/genres";
import type { ChartResponse, ScrobblePage, TopArtist, TopTrack } from "@/lib/lastfm/types";
import {
  artistPlaysIn,
  bestIndexFor,
  daysElapsed,
  firstOfArtist,
  hiddenTrack,
  loopCandidate,
  maxRepeat,
  monthRanges,
  nightShare,
  oldest,
  peakDay,
  playsIn,
  weekRanges,
  type Chart,
  type Play,
  type Range,
} from "./year-moments";

const CONCURRENCY = 3;
/** Páginas lidas numa semana (200 scrobbles cada). Acima disso, a semana não dá certeza. */
const WEEK_PAGES = 10;
/** Amostra da madrugada: a página mais recente de um mês sim, um não. */
const NIGHT_MONTH_STEP = 2;
/** Até 500 itens por mês (teto da rota): a maioria dos meses vem completa. */
const MONTH_CHART_LIMIT = 500;
const TOP_PHOTOS = 5;

export type YearMoments = {
  firstPlay: { at: number; title: string; artist: string; image: string | null; replays: number | null } | null;
  loop: { day: number; title: string; artist: string; times: number; image: string | null } | null;
  trackPeak: { day: number; plays: number } | null;
  artistSince: number | null;
  hidden: { title: string; artist: string; image: string | null } | null;
  night: { pct: number; sample: number };
  perDay: number;
  /** Foto do Deezer (picture_xl, pela rota de artista) do top 5. */
  artistPhotos: Record<string, string | null>;
  /** Capa da música do ano, quando o gráfico não trouxe. */
  trackCover: string | null;
};

type Get = <T>(url: string) => Promise<T>;

export type MomentsInput = {
  username: string;
  year: number;
  nowSeconds: number;
  yearRange: Range;
  totalPlays: number;
  /** Gráfico de músicas do ano (até 200, com o total de itens). */
  yearTracks: ChartResponse;
  topArtists: TopArtist[];
  /** 2025 inteiro, quando a conta já existia. */
  prevRange: Range | null;
};

const asChart = (c: ChartResponse): Chart => ({
  items: (c.items as (TopTrack | TopArtist)[]).map((r) => ({
    name: r.name,
    artist: "artist" in r ? r.artist : undefined,
    playcount: r.playcount,
  })),
  totalItems: c.totalItems,
});

/** Busca os momentos do ano. `get` é o getJson do loader (com o sinal de cancelamento). */
export async function loadYearMoments(input: MomentsInput, get: Get, signal: AbortSignal): Promise<YearMoments> {
  const { username, year, nowSeconds, yearRange } = input;
  const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (signal.aborted) throw err;
      return fallback;
    }
  };
  const chart = (type: "artists" | "tracks", r: Range, limit = MONTH_CHART_LIMIT) =>
    get<ChartResponse>(`/api/lastfm/chart?${new URLSearchParams({ user: username, type, from: String(r.from), to: String(r.to), limit: String(limit) })}`);
  const scrobbles = (r: Range, page: number) =>
    get<ScrobblePage>(`/api/lastfm/scrobbles?${new URLSearchParams({ user: username, from: String(r.from), to: String(r.to), page: String(page) })}`);
  const toPlays = (p: ScrobblePage): Play[] => p.tracks.map((t) => ({ name: t.name, artist: t.artist, playedAt: t.playedAt, imageUrl: t.imageUrl }));

  /** Todas as páginas de uma semana (ou null se passar do teto). */
  const weekCache = new Map<string, Promise<Play[] | null>>();
  const readWeek = (r: Range) => {
    const key = `${r.from}-${r.to}`;
    let p = weekCache.get(key);
    if (!p) {
      p = safe(async () => {
        const first = await scrobbles(r, 1);
        if (first.totalPages > WEEK_PAGES) return null;
        const rest = await mapWithLimit(
          Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => i + 2),
          CONCURRENCY,
          (page) => scrobbles(r, page),
        );
        return [first, ...rest].flatMap(toPlays);
      }, null);
      weekCache.set(key, p);
    }
    return p;
  };

  const months = monthRanges(year, nowSeconds);
  const top1 = input.yearTracks.items[0] as TopTrack | undefined;
  const artist1 = input.topArtists[0];

  // 1) Gráficos por mês (músicas e artistas) e a amostra da madrugada.
  const [monthTracks, monthArtists, nightPages] = await Promise.all([
    mapWithLimit(months, 1, (m) => safe(async () => asChart(await chart("tracks", m)), null as Chart | null)),
    mapWithLimit(months, 1, (m) => safe(async () => asChart(await chart("artists", m)), null as Chart | null)),
    mapWithLimit(
      months.filter((_, i) => i % NIGHT_MONTH_STEP === 0),
      1,
      (m) => safe(async () => toPlays(await scrobbles(m, 1)), [] as Play[]),
    ),
  ]);
  const mt = monthTracks.filter((c): c is Chart => c !== null);
  const monthsOk = mt.length === months.length;

  // 2) Primeiro scrobble do ano: a última página do começo de janeiro.
  const firstPlay = await safe(async () => {
    // Primeiro os 2 primeiros dias (poucas páginas); se estiverem vazios, janeiro inteiro.
    const janEnd = Math.min(months[0]?.to ?? yearRange.to, nowSeconds);
    const windows: Range[] = [
      { from: yearRange.from, to: Math.min(yearRange.from + 2 * 86_400 - 1, janEnd) },
      { from: yearRange.from, to: janEnd },
    ];
    let o: Play | null = null;
    for (const w of windows) {
      const p1 = await scrobbles(w, 1);
      if (!p1.total) continue;
      if (p1.totalPages > 50) return null;
      const last = p1.totalPages > 1 ? await scrobbles(w, p1.totalPages) : p1;
      o = oldest(toPlays(last));
      break;
    }
    if (!o) return null;
    // Quantas vezes ela tocou no ano: pela lista do ano; se ela não estiver lá (lista cortada em 200),
    // pela soma dos meses, quando todos vieram completos. Sem certeza, null (a frase some).
    const yt = asChart(input.yearTracks);
    let plays = playsIn(yt, o.name, o.artist);
    if (plays === 0 && monthsOk && mt.every((c) => c.items.length >= c.totalItems)) {
      plays = mt.reduce((sum, c) => sum + playsIn(c, o.name, o.artist), 0);
    }
    const replays = plays > 0 ? plays - 1 : null;
    return { at: o.playedAt, title: o.name, artist: o.artist, image: o.imageUrl ?? null, replays };
  }, null);

  /** Semana do mês `mi` em que a música mais tocou (gráficos por semana). */
  const bestWeek = (mi: number, title: string, artist: string) =>
    safe(async () => {
      const weeks = weekRanges(months[mi]);
      const charts = await mapWithLimit(weeks, CONCURRENCY, async (w) => asChart(await chart("tracks", w)));
      const wi = bestIndexFor(charts, title, artist);
      return wi < 0 ? null : weeks[wi];
    }, null as Range | null);

  // 3) Auge da música do ano e o loop do dia (as semanas de pico, lidas página a página).
  const trackPeak =
    top1 && monthsOk
      ? await safe(async () => {
          const mi = bestIndexFor(mt, top1.name, top1.artist);
          if (mi < 0) return null;
          const week = await bestWeek(mi, top1.name, top1.artist);
          const plays = week ? await readWeek(week) : null;
          return plays ? peakDay(plays, top1.name, top1.artist) : null;
        }, null)
      : null;

  const loop = monthsOk
    ? await safe(async () => {
        const cand = loopCandidate(mt);
        if (!cand) return null;
        const week = await bestWeek(cand.index, cand.title, cand.artist);
        const plays = week ? await readWeek(week) : null;
        return plays ? maxRepeat(plays) : null;
      }, null)
    : null;

  // 4) Primeira vez com o artista nº 1: o primeiro mês e a primeira semana em que ele aparece.
  // Só vale se todos os meses e semanas anteriores vieram completos (sem certeza, fica null).
  const artistSince = artist1
    ? await safe(async () => {
        let mi = -1;
        for (let i = 0; i < monthArtists.length; i++) {
          const c = monthArtists[i];
          if (!c) return null;
          if (artistPlaysIn(c, artist1.name) > 0) {
            mi = i;
            break;
          }
          if (c.items.length < c.totalItems) return null;
        }
        if (mi < 0) return null;
        const weeks = weekRanges(months[mi]);
        for (const w of weeks) {
          const c = asChart(await chart("artists", w));
          if (artistPlaysIn(c, artist1.name) > 0) {
            const plays = await readWeek(w);
            return plays ? firstOfArtist(plays, artist1.name) : null;
          }
          if (c.items.length < c.totalItems) return null;
        }
        return null;
      }, null)
    : null;

  // 5) Faixa escondida: a mais tocada de 2025 que não tocou em 2026 (só com certeza).
  const hidden = input.prevRange
    ? await safe(async () => {
        const prev = asChart(await chart("tracks", input.prevRange!, 10));
        const row = hiddenTrack(prev, asChart(input.yearTracks), monthsOk ? mt : []);
        if (!row?.artist) return null;
        const info = await safe(
          () => get<{ imageUrl: string | null }>(`/api/lastfm/track?${new URLSearchParams({ artist: row.artist!, track: row.name })}`),
          { imageUrl: null },
        );
        return { title: row.name, artist: row.artist, image: info.imageUrl };
      }, null)
    : null;

  // 6) Fotos do Deezer do top 5 e a capa da música do ano.
  const photos = await mapWithLimit(input.topArtists.slice(0, TOP_PHOTOS), CONCURRENCY, (a) =>
    safe(async () => (await get<{ imageUrl: string | null }>(`/api/lastfm/artist?${new URLSearchParams({ name: a.name })}`)).imageUrl, null),
  );
  const trackCover =
    top1 && !top1.imageUrl
      ? await safe(
          async () => (await get<{ imageUrl: string | null }>(`/api/lastfm/track?${new URLSearchParams({ artist: top1.artist, track: top1.name })}`)).imageUrl,
          null,
        )
      : (top1?.imageUrl ?? null);

  return {
    firstPlay,
    loop,
    trackPeak,
    artistSince,
    hidden,
    night: nightShare(nightPages.flat()),
    perDay: input.totalPlays / daysElapsed(year, nowSeconds),
    artistPhotos: Object.fromEntries(input.topArtists.slice(0, TOP_PHOTOS).map((a, i) => [a.name, photos[i]])),
    trackCover,
  };
}
