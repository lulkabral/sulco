// Datas do Beatback 2026: o ano e a contagem regressiva para a estreia em 30/11/2026.

export const BEATBACK_YEAR = 2026;
/**
 * Estreia oficial do Beatback 2026: 30 de novembro de 2026, 09h00 (horário de Brasília).
 * Antes disso o servidor não abre o Beatback de ninguém (só a contagem).
 */
export const BEATBACK_LAUNCH_MS = Date.parse("2026-11-30T09:00:00-03:00");

/** O Beatback já estreou neste instante? */
export function isBeatbackLive(nowMs: number, launchMs = BEATBACK_LAUNCH_MS): boolean {
  return nowMs >= launchMs;
}

/** O Beatback já estreou agora? Só para código de servidor que já chamou `connection()`. */
export function isBeatbackLiveNow(): boolean {
  return isBeatbackLive(Date.now());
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
