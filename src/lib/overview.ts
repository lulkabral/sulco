// Contas da aba "Visão geral": dia a dia, hora favorita, destaques e a ficha de cada item.
// Tudo puro (sem rede): recebe os scrobbles já buscados e devolve números.
// Datas e horas seguem o fuso do aparelho (`Date` local), como o resto do perfil.

import type { Scrobble } from "@/lib/lastfm/types";
import { rankKey, type RankChange } from "@/lib/rank-change";

/** O dia a dia só é contado em períodos de até 31 dias (mais que isso, só os gráficos do Last.fm). */
export const OVERVIEW_MAX_DAYS = 31;
/** Páginas de scrobbles que a Visão geral aceita buscar (200 por página = 5.000 scrobbles). */
export const OVERVIEW_MAX_PAGES = 25;
/** Repetições no mesmo dia para virar destaque "No repeat". */
export const REPEAT_MIN = 3;

/** true se o intervalo cabe no dia a dia (até 31 dias, com 1 hora de folga para o horário de verão). */
export function fitsDayByDay(range: { from: number; to: number }): boolean {
  return range.to - range.from <= OVERVIEW_MAX_DAYS * 86_400 + 3_600;
}

/** Começo (meia-noite local) de cada dia, do dia de `from` até o de `to`. No máximo 400 dias. */
export function dayStarts(from: number, to: number): number[] {
  const day = new Date(from * 1000);
  day.setHours(0, 0, 0, 0);
  const out: number[] = [];
  while (day.getTime() / 1000 <= to && out.length < 400) {
    out.push(day.getTime() / 1000);
    day.setDate(day.getDate() + 1);
  }
  return out;
}

/** Posição do dia em `starts` (o último começo antes do momento), ou -1 se cair antes do primeiro. */
export function dayIndexOf(starts: readonly number[], playedAt: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= playedAt) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** Quantos scrobbles (que passam no filtro) caíram em cada dia. */
export function countByDay(
  scrobbles: readonly Scrobble[],
  starts: readonly number[],
  match: (s: Scrobble) => boolean = () => true,
): number[] {
  const counts = starts.map(() => 0);
  for (const s of scrobbles) {
    if (!match(s)) continue;
    const i = dayIndexOf(starts, s.playedAt);
    if (i >= 0) counts[i]++;
  }
  return counts;
}

/** Scrobbles por hora do dia (0 a 23, no fuso do aparelho). */
export function countByHour(scrobbles: readonly Scrobble[]): number[] {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const s of scrobbles) hours[new Date(s.playedAt * 1000).getHours()]++;
  return hours;
}

/** Posição do maior valor (o primeiro, no empate), ou -1 se tudo for zero. */
export function peakIndex(values: readonly number[]): number {
  let best = -1;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > 0 && (best === -1 || values[i] > values[best])) best = i;
  }
  return best;
}

/** Porcentagem arredondada (0 se o total for 0). */
export function sharePct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export const matchArtist = (artist: string) => {
  const k = rankKey(artist);
  return (s: Scrobble) => rankKey(s.artist) === k;
};
export const matchTrack = (artist: string, name: string) => {
  const k = rankKey(artist, name);
  return (s: Scrobble) => rankKey(s.artist, s.name) === k;
};
export const matchAlbum = (artist: string, album: string) => {
  const k = rankKey(artist, album);
  return (s: Scrobble) => s.album !== "" && rankKey(s.artist, s.album) === k;
};

/** Contagem por nome, do mais tocado para o menos (no empate, o que apareceu primeiro). */
function tally(names: readonly string[]): [string, number][] {
  const counts = new Map<string, { name: string; n: number; first: number }>();
  names.forEach((name, i) => {
    const k = rankKey(name);
    const entry = counts.get(k);
    if (entry) entry.n++;
    else counts.set(k, { name, n: 1, first: i });
  });
  return [...counts.values()].sort((a, b) => b.n - a.n || a.first - b.first).map((e) => [e.name, e.n]);
}

export type ItemStats = {
  plays: number;
  /** Em quantos dias tocou. */
  daysOn: number;
  /** Plays por dia (mesma ordem de `starts`). */
  perDay: number[];
  /** Primeira e última vez no período (timestamp), ou null. */
  first: number | null;
  last: number | null;
  /** Músicas mais tocadas entre esses scrobbles. */
  tracks: [string, number][];
  /** Álbuns mais tocados entre esses scrobbles (sem os sem nome). */
  albums: [string, number][];
  /** Artistas mais tocados entre esses scrobbles. */
  artists: [string, number][];
};

/** Números de um artista, música, álbum ou dia, a partir dos scrobbles que passam no filtro. */
export function itemStats(
  scrobbles: readonly Scrobble[],
  starts: readonly number[],
  match: (s: Scrobble) => boolean,
): ItemStats {
  const list = scrobbles.filter(match);
  const perDay = countByDay(list, starts);
  const times = list.map((s) => s.playedAt);
  return {
    plays: list.length,
    daysOn: perDay.filter((n) => n > 0).length,
    perDay,
    first: times.length ? Math.min(...times) : null,
    last: times.length ? Math.max(...times) : null,
    tracks: tally(list.map((s) => s.name)),
    albums: tally(list.filter((s) => s.album !== "").map((s) => s.album)),
    artists: tally(list.map((s) => s.artist)),
  };
}

/** Scrobbles de um dia, do mais antigo para o mais novo. */
export function scrobblesOfDay(scrobbles: readonly Scrobble[], starts: readonly number[], index: number): Scrobble[] {
  return scrobbles.filter((s) => dayIndexOf(starts, s.playedAt) === index).sort((a, b) => a.playedAt - b.playedAt);
}

export type RepeatDay = { name: string; artist: string; count: number; day: number };

/** A música que mais se repetiu num mesmo dia (pelo menos REPEAT_MIN vezes), ou null. */
export function onRepeat(scrobbles: readonly Scrobble[], starts: readonly number[]): RepeatDay | null {
  const counts = new Map<string, RepeatDay>();
  for (const s of scrobbles) {
    const day = dayIndexOf(starts, s.playedAt);
    if (day < 0) continue;
    const k = `${day}\u0000${rankKey(s.artist, s.name)}`;
    const entry = counts.get(k);
    if (entry) entry.count++;
    else counts.set(k, { name: s.name, artist: s.artist, count: 1, day });
  }
  let best: RepeatDay | null = null;
  for (const entry of counts.values()) {
    if (entry.count >= REPEAT_MIN && (!best || entry.count > best.count)) best = entry;
  }
  return best;
}

export type Highlight =
  | { kind: "share"; index: number; pct: number }
  | { kind: "climb"; index: number; delta: number }
  | { kind: "repeat"; repeat: RepeatDay }
  | { kind: "bigDay"; day: number; count: number }
  | { kind: "debut"; index: number }
  | { kind: "newArtists"; indices: number[] };

type HighlightInput = {
  artists: readonly { name: string; playcount: number }[];
  tracks: readonly { name: string; artist: string; playcount: number }[];
  artistChanges: readonly (RankChange | null)[] | null;
  trackChanges: readonly (RankChange | null)[] | null;
  total: number;
  /** Dia a dia (quando há scrobbles) e a música em repeat. */
  daily: readonly number[] | null;
  repeat: RepeatDay | null;
};

/**
 * Cartões de "Destaques", na ordem em que aparecem. Só entra o que tem dado:
 * - peso do nº 1 (sempre que há artista e total);
 * - maior subida e estreia mais alta entre as músicas (precisam da comparação);
 * - música em repeat e maior dia (precisam do dia a dia);
 * - artistas novos no top 10.
 */
export function buildHighlights(input: HighlightInput): Highlight[] {
  const out: Highlight[] = [];
  const { artists, tracks, artistChanges, trackChanges, total, daily, repeat } = input;
  if (artists.length > 0 && total > 0) out.push({ kind: "share", index: 0, pct: sharePct(artists[0].playcount, total) });

  if (trackChanges) {
    let climb: { index: number; delta: number } | null = null;
    trackChanges.forEach((c, index) => {
      if (index < tracks.length && c?.status === "up" && (!climb || c.delta > climb.delta)) climb = { index, delta: c.delta };
    });
    if (climb) out.push({ kind: "climb", ...(climb as { index: number; delta: number }) });
  }
  if (repeat) out.push({ kind: "repeat", repeat });
  if (daily) {
    const day = peakIndex(daily);
    if (day >= 0) out.push({ kind: "bigDay", day, count: daily[day] });
  }
  if (trackChanges) {
    const index = trackChanges.findIndex((c, i) => i < tracks.length && c?.status === "new");
    if (index >= 0) out.push({ kind: "debut", index });
  }
  if (artistChanges) {
    const indices = artistChanges
      .map((c, i) => (i < Math.min(10, artists.length) && c?.status === "new" ? i : -1))
      .filter((i) => i >= 0);
    if (indices.length > 0) out.push({ kind: "newArtists", indices });
  }
  return out;
}
