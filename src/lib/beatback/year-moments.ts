// Dados novos do Beatback v20 (PLANO-BEATBACK.md, seção 11), só as contas: sem rede aqui.
// A busca é dirigida (decisão do dono, 28/11/2026): o ano inteiro de scrobbles passa do limite de
// 50 páginas, então os gráficos por mês e por semana apontam o pico e só as páginas dessa semana
// são lidas. Dias e horas usam o fuso do navegador da pessoa.

import { artistKey } from "./stats";

export type Range = { from: number; to: number };
export type Play = { artist: string; name: string; playedAt: number; imageUrl?: string | null };
export type ChartRow = { name: string; artist?: string; playcount: number };
export type Chart = { items: ChartRow[]; totalItems: number };

const DAY = 86_400;

/** Os meses do ano até agora (intervalos de 1 mês, no fuso local), para os gráficos e as amostras. */
export function monthRanges(year: number, nowSeconds: number): Range[] {
  const out: Range[] = [];
  for (let m = 0; m < 12; m++) {
    const from = Math.floor(new Date(year, m, 1).getTime() / 1000);
    if (from >= nowSeconds) break;
    const to = Math.min(Math.floor(new Date(year, m + 1, 1).getTime() / 1000) - 1, nowSeconds);
    out.push({ from, to });
  }
  return out;
}

/** Fatias de 7 dias de um intervalo (a última pode ser menor). */
export function weekRanges(r: Range): Range[] {
  const out: Range[] = [];
  for (let from = r.from; from < r.to; from += 7 * DAY) out.push({ from, to: Math.min(from + 7 * DAY - 1, r.to) });
  return out;
}

const same = (a: string, b: string) => artistKey(a) === artistKey(b);
const trackMatch = (row: { name: string; artist?: string }, title: string, artist: string) =>
  same(row.name, title) && (!row.artist || same(row.artist, artist));

/** Plays de uma música num gráfico (0 se não aparece). */
export function playsIn(chart: Chart, title: string, artist: string): number {
  return chart.items.find((r) => trackMatch(r, title, artist))?.playcount ?? 0;
}

/** Plays de um artista num gráfico de artistas (0 se não aparece). */
export function artistPlaysIn(chart: Chart, artist: string): number {
  return chart.items.find((r) => same(r.name, artist))?.playcount ?? 0;
}

/** Índice do gráfico em que a música mais tocou (ou -1). */
export function bestIndexFor(charts: Chart[], title: string, artist: string): number {
  let best = -1;
  let max = 0;
  charts.forEach((c, i) => {
    const p = playsIn(c, title, artist);
    if (p > max) {
      max = p;
      best = i;
    }
  });
  return best;
}

/** A música com mais plays num mesmo gráfico de mês: a candidata ao loop do dia. */
export function loopCandidate(charts: Chart[]): { index: number; title: string; artist: string; plays: number } | null {
  let best: { index: number; title: string; artist: string; plays: number } | null = null;
  charts.forEach((c, index) => {
    const top = c.items[0];
    if (top && top.artist && (!best || top.playcount > best.plays)) best = { index, title: top.name, artist: top.artist, plays: top.playcount };
  });
  return best;
}

/** Chave do dia local ("2026-03-03") e o meio-dia desse dia em segundos (para mostrar a data). */
export function localDay(sec: number): { key: string; noon: number } {
  const d = new Date(sec * 1000);
  const noon = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 1000);
  return { key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, noon };
}

/** O dia em que uma mesma música mais tocou entre os scrobbles lidos. */
export function maxRepeat(plays: Play[]): { day: number; title: string; artist: string; times: number; image: string | null } | null {
  const counts = new Map<string, { day: number; title: string; artist: string; times: number; image: string | null }>();
  for (const p of plays) {
    const { key, noon } = localDay(p.playedAt);
    const k = `${key}|${artistKey(p.artist)}|${artistKey(p.name)}`;
    const cur = counts.get(k);
    if (cur) cur.times++;
    else counts.set(k, { day: noon, title: p.name, artist: p.artist, times: 1, image: p.imageUrl ?? null });
  }
  let best: { day: number; title: string; artist: string; times: number; image: string | null } | null = null;
  for (const v of counts.values()) if (!best || v.times > best.times || (v.times === best.times && v.day < best.day)) best = v;
  return best;
}

/** O dia com mais plays de uma música entre os scrobbles lidos. */
export function peakDay(plays: Play[], title: string, artist: string): { day: number; plays: number } | null {
  const mine = plays.filter((p) => trackMatch({ name: p.name, artist: p.artist }, title, artist));
  const m = maxRepeat(mine);
  return m ? { day: m.day, plays: m.times } : null;
}

/** O scrobble mais antigo de um artista entre os lidos (segundos), ou null. */
export function firstOfArtist(plays: Play[], artist: string): number | null {
  let first: number | null = null;
  for (const p of plays) if (same(p.artist, artist) && (first === null || p.playedAt < first)) first = p.playedAt;
  return first;
}

/** O scrobble mais antigo da lista. */
export function oldest(plays: Play[]): Play | null {
  return plays.reduce<Play | null>((a, p) => (!a || p.playedAt < a.playedAt ? p : a), null);
}

/** Amostra mínima para estimar a madrugada (o selo corujão só sai com amostra grande). */
export const NIGHT_MIN_SAMPLE = 600;

/** Parte dos plays entre 0h e 5h (hora local), numa amostra de scrobbles. */
export function nightShare(plays: Play[]): { pct: number; sample: number } {
  if (!plays.length) return { pct: 0, sample: 0 };
  const night = plays.filter((p) => new Date(p.playedAt * 1000).getHours() < 5).length;
  return { pct: Math.round((night / plays.length) * 100), sample: plays.length };
}

/** Dias do ano já passados (para a média de músicas por dia). */
export function daysElapsed(year: number, nowSeconds: number): number {
  const start = new Date(year, 0, 1).getTime() / 1000;
  const end = Math.min(nowSeconds, new Date(year + 1, 0, 1).getTime() / 1000);
  return Math.max(1, Math.ceil((end - start) / DAY));
}

/**
 * Faixa escondida: a mais tocada de 2025 que não tocou nenhuma vez em 2026.
 * Só afirma "nenhuma vez" quando a lista de 2026 está completa (o gráfico do ano inteiro, ou todos os
 * meses, trouxeram todas as músicas). Sem certeza, devolve null e a cena é pulada.
 */
export function hiddenTrack(prev: Chart, year: Chart, months: Chart[]): ChartRow | null {
  const yearComplete = year.items.length >= year.totalItems;
  const monthsComplete = months.length > 0 && months.every((m) => m.items.length >= m.totalItems);
  if (!yearComplete && !monthsComplete) return null;
  const lists = yearComplete ? [year] : months;
  for (const cand of prev.items.slice(0, 10)) {
    if (!cand.artist) continue;
    if (lists.every((c) => playsIn(c, cand.name, cand.artist!) === 0)) return cand;
  }
  return null;
}
