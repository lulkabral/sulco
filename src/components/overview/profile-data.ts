"use client";

import { useEffect, useState } from "react";
import { previousMonth } from "@/lib/artist-profile";
import type { Limiter } from "@/lib/limiter";
import { parseParts } from "@/lib/profile-stream";

/**
 * Fichas já buscadas nesta visita (abrir de novo é instantâneo), por endereço.
 * Falha sai do mapa para a próxima abertura tentar de novo.
 */
const cache = new Map<string, Promise<unknown>>();

function fetchOnce<T>(url: string, gate?: Limiter): Promise<T | null> {
  let pending = cache.get(url) as Promise<T | null> | undefined;
  if (!pending) {
    const ask = () => fetch(url);
    pending = (gate ? gate(ask) : ask())
      .then((res) => (res.ok ? (res.json() as Promise<T>) : null))
      .catch(() => null)
      .then((data) => {
        if (!data) cache.delete(url);
        return data;
      });
    cache.set(url, pending);
  }
  return pending;
}

/** Endereço de uma rota de ficha, com o mês anterior no relógio da pessoa. */
export function profileUrl(
  route: "track-profile" | "album-profile" | "album-tracks",
  params: Record<string, string>): string {
  const { from, to } = previousMonth(new Date());
  return `/api/lastfm/${route}?${new URLSearchParams({ ...params, from: String(from), to: String(to) })}`;
}

export type ProfileState<T> =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; data: T };

/**
 * "Tentar de novo" de uma ficha: esquece o que veio desse endereço (inclusive as partes que
 * deram certo, para a ficha vir inteira e coerente) e avisa quem mostra esse endereço.
 */
const retryListeners = new Set<(url: string) => void>();
function retryUrl(url: string) {
  cache.delete(url);
  partsCache.delete(url);
  for (const listener of retryListeners) listener(url);
}

/** Número de tentativas do endereço: muda quando alguém pede "Tentar de novo". */
function useAttempt(url: string | null): number {
  const [attempt, setAttempt] = useState({ url, n: 0 });
  useEffect(() => {
    if (!url) return;
    const listener = (u: string) => {
      if (u === url) setAttempt((a) => ({ url, n: a.url === url ? a.n + 1 : 1 }));
    };
    retryListeners.add(listener);
    return () => {
      retryListeners.delete(listener);
    };
  }, [url]);
  return attempt.url === url ? attempt.n : 0;
}

/**
 * Busca a ficha do endereço (uma vez por visita) e devolve carregando, erro ou os dados. Sem
 * endereço, não busca. `gate`: fila dividida com as outras buscas da ficha, se houver.
 */
export function useProfile<T>(url: string | null, gate?: Limiter): ProfileState<T> {
  const attempt = useAttempt(url);
  const [state, setState] = useState<{ url: string; attempt: number; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetchOnce<T>(url, gate).then((data) => alive && setState({ url, attempt, data }));
    return () => {
      alive = false;
    };
  }, [url, attempt, gate]);
  if (!url || state?.url !== url || state.attempt !== attempt) return { status: "loading" };
  return state.data ? { status: "ready", data: state.data } : { status: "error", retry: () => retryUrl(url) };
}

/**
 * Ficha que chega em partes (NDJSON, `src/lib/profile-stream.ts`): uma promessa por parte, que
 * resolve assim que a linha dela chega, ou com null se a conexão acabar sem ela. Fica guardada
 * na visita como as outras; se a 1ª parte faltar, sai do mapa para a próxima abertura tentar.
 */
const partsCache = new Map<string, Map<string, Promise<unknown>>>();

function fetchPartsOnce(url: string, names: readonly string[]): Map<string, Promise<unknown>> {
  const cached = partsCache.get(url);
  if (cached) return cached;
  const resolvers = new Map<string, (data: unknown) => void>();
  const promises = new Map(
    names.map((name) => [name, new Promise<unknown>((resolve) => resolvers.set(name, resolve))] as const),
  );
  partsCache.set(url, promises);
  const got = new Set<string>();
  const nulls = new Set<string>();
  (async () => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok || !res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        const chunk = done ? `${decoder.decode()}\n` : decoder.decode(value, { stream: true });
        const { parts, rest } = parseParts(buffer, chunk);
        buffer = rest;
        for (const { part, data } of parts) {
          got.add(part);
          if (data === null) nulls.add(part);
          resolvers.get(part)?.(data);
        }
        if (done) break;
      }
    } catch {
      // Rede caiu: as partes que faltam resolvem com null logo abaixo.
    } finally {
      for (const [name, resolve] of resolvers) if (!got.has(name)) resolve(null);
      // Qualquer parte que faltou (ou veio null, falha no servidor) não fica guardada: a próxima
      // abertura busca de novo. Quem está na tela vê o erro com "Tentar de novo".
      const failed = names.some((name) => !got.has(name) || nulls.has(name));
      if (failed && partsCache.get(url) === promises) partsCache.delete(url);
    }
  })();
  return promises;
}

/** Estado de uma parte da ficha (carregando, erro ou os dados). Sem endereço, não busca. */
export function useProfilePart<T>(url: string | null, names: readonly string[], part: string): ProfileState<T> {
  const attempt = useAttempt(url);
  const [state, setState] = useState<{ url: string; attempt: number; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetchPartsOnce(url, names)
      .get(part)
      ?.then((data) => alive && setState({ url, attempt, data: (data as T | null) ?? null }));
    return () => {
      alive = false;
    };
    // `names` é uma lista fixa de quem chama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, part, attempt]);
  if (!url || state?.url !== url || state.attempt !== attempt) return { status: "loading" };
  return state.data ? { status: "ready", data: state.data } : { status: "error", retry: () => retryUrl(url) };
}
