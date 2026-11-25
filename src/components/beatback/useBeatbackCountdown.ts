"use client";

import { useSyncExternalStore } from "react";
import { BEATBACK_LAUNCH_MS, countdownParts } from "@/lib/beatback/dates";

// Relógio compartilhado por segundo (só roda no navegador enquanto houver componente montado).
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let currentSecond = 0;

function subscribeClock(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === null && typeof window !== "undefined") {
    currentSecond = Math.floor(Date.now() / 1000) * 1000;
    timer = setInterval(() => {
      currentSecond = Math.floor(Date.now() / 1000) * 1000;
      listeners.forEach((fn) => fn());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getClientNow(): number {
  if (currentSecond === 0 && typeof window !== "undefined") {
    currentSecond = Math.floor(Date.now() / 1000) * 1000;
  }
  return currentSecond;
}

/** Hook cliente com a contagem regressiva até 01/12/2026 (null no SSR para evitar erro de hidratação). */
export function useBeatbackCountdown() {
  const nowMs = useSyncExternalStore(subscribeClock, getClientNow, () => null);
  return nowMs === null ? null : countdownParts(nowMs, BEATBACK_LAUNCH_MS);
}
