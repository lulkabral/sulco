// Datas do Beatback 2026: trimestres do ano no fuso local e contagem regressiva para 01/12/2026.

export const BEATBACK_YEAR = 2026;
/** Estreia oficial do Beatback 2026: 1º de dezembro de 2026, 00h00 (horário de Brasília). */
export const BEATBACK_LAUNCH_MS = Date.parse("2026-12-01T00:00:00-03:00");

/** Mesmo bloco de 10 min de src/lib/months.ts para que o cache da CDN funcione. */
const STEP = 600;

export const QUARTER_IDS = ["q1", "q2", "q3", "q4"] as const;
export type QuarterId = (typeof QUARTER_IDS)[number];

export type QuarterRange = {
  id: QuarterId;
  from: number;
  to: number;
  ongoing: boolean;
};

/**
 * Os 4 trimestres de `year` no fuso do aparelho (timestamps UNIX em segundos):
 * Q1 (Jan–Mar), Q2 (Abr–Jun), Q3 (Jul–Set), Q4 (Out–Dez).
 * Trimestres futuros ficam de fora; o trimestre em andamento termina em `now` (arredondado em 10 min).
 */
export function quarterRanges(year: number, nowSeconds: number): QuarterRange[] {
  const now = Math.floor(nowSeconds / STEP) * STEP;
  const out: QuarterRange[] = [];

  for (let i = 0; i < 4; i++) {
    const startMonth = i * 3;
    const from = Math.floor(new Date(year, startMonth, 1).getTime() / 1000);
    const end = Math.floor(new Date(year, startMonth + 3, 1).getTime() / 1000) - 1;
    if (from > now) continue;
    const ongoing = end >= now;
    const to = ongoing ? now : end;
    if (to <= from) continue;
    out.push({ id: QUARTER_IDS[i], from, to, ongoing });
  }

  return out;
}

export type CountdownParts = {
  done: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

/** Tempo restante até `targetMs` (em ms), quebrado em dias, horas, minutos e segundos. */
export function countdownParts(nowMs: number, targetMs = BEATBACK_LAUNCH_MS): CountdownParts {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff === 0) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86_400);
  const hours = Math.floor((totalSec % 86_400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { done: false, days, hours, minutes, seconds };
}
