"use client";

import { useEffect, useState } from "react";
import { previousMonth } from "@/lib/artist-profile";
import { parseParts } from "@/lib/profile-stream";

/**
 * Fichas já buscadas nesta visita (abrir de novo é instantâneo), por endereço.
 * Falha sai do mapa para a próxima abertura tentar de novo.
 */
const cache = new Map<string, Promise<unknown>>();

function fetchOnce<T>(url: string): Promise<T | null> {
  let pending = cache.get(url) as Promise<T | null> | undefined;
  if (!pending) {
    pending = fetch(url)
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
  route: "artist-profile" | "track-profile" | "album-profile" | "album-tracks" | "artist-favorites",
  params: Record<string, string>): string {
  const { from, to } = previousMonth(new Date());
  return `/api/lastfm/${route}?${new URLSearchParams({ ...params, from: String(from), to: String(to) })}`;
}

export type ProfileState<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

/** Busca a ficha do endereço (uma vez por visita) e devolve carregando, erro ou os dados. Sem endereço, não busca. */
export function useProfile<T>(url: string | null): ProfileState<T> {
  const [state, setState] = useState<{ url: string; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetchOnce<T>(url).then((data) => alive && setState({ url, data }));
    return () => {
      alive = false;
    };
  }, [url]);
  if (!url || state?.url !== url) return { status: "loading" };
  return state.data ? { status: "ready", data: state.data } : { status: "error" };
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
  (async () => {
    try {
      const res = await fetch(url);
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
          resolvers.get(part)?.(data);
        }
        if (done) break;
      }
    } catch {
      // Rede caiu: as partes que faltam resolvem com null logo abaixo.
    } finally {
      for (const [name, resolve] of resolvers) if (!got.has(name)) resolve(null);
      if (!got.has(names[0])) partsCache.delete(url);
    }
  })();
  return promises;
}

/** Estado de uma parte da ficha (carregando, erro ou os dados). Sem endereço, não busca. */
export function useProfilePart<T>(url: string | null, names: readonly string[], part: string): ProfileState<T> {
  const [state, setState] = useState<{ url: string; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetchPartsOnce(url, names)
      .get(part)
      ?.then((data) => alive && setState({ url, data: (data as T | null) ?? null }));
    return () => {
      alive = false;
    };
    // `names` é uma lista fixa de quem chama.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, part]);
  if (!url || state?.url !== url) return { status: "loading" };
  return state.data ? { status: "ready", data: state.data } : { status: "error" };
}
