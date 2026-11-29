// Cache curto do Beatback no sessionStorage do navegador (só na aba atual, nada enviado ao servidor).
// Evita refazer toda a carga quando a pessoa recarrega a página ou volta para o próprio link.

import { BEATBACK_YEAR } from "./dates";
import type { BeatbackData } from "./loader";

const PREFIX = "sulco:beatback:v5:";
/** 10 minutos: abaixo dos 15 min de assinatura das prévias da Deezer, mantendo áudio válido. */
export const BEATBACK_SESSION_TTL_MS = 10 * 60 * 1000;
/** Máximo de perfis mantidos na sessão para não estourar a cota do sessionStorage. */
const MAX_ENTRIES = 3;

type StoredEntry = {
  savedAt: number;
  data: BeatbackData;
};

function cacheKey(username: string, year: number): string {
  return `${PREFIX}${year}:${username.trim().toLowerCase()}`;
}

function defaultStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function readBeatbackCache(
  username: string,
  year = BEATBACK_YEAR,
  now = Date.now(),
  storage: Storage | null = defaultStorage(),
): BeatbackData | null {
  if (!storage) return null;
  const key = cacheKey(username, year);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredEntry> | null;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.data || typeof parsed.data !== "object") {
      storage.removeItem(key);
      return null;
    }
    if (now - parsed.savedAt > BEATBACK_SESSION_TTL_MS || parsed.savedAt > now + 60_000) {
      storage.removeItem(key);
      return null;
    }
    const d = parsed.data;
    if (
      d.empty ||
      !d.user?.username ||
      !Array.isArray(d.topArtists) ||
      !Array.isArray(d.topAlbums) ||
      !Array.isArray(d.topTracks)
    ) {
      storage.removeItem(key);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

export function writeBeatbackCache(
  username: string,
  data: BeatbackData,
  year = BEATBACK_YEAR,
  now = Date.now(),
  storage: Storage | null = defaultStorage(),
): void {
  if (!storage || data.empty) return;
  const key = cacheKey(username, year);
  try {
    // Limpa entradas mais antigas se já houver MAX_ENTRIES guardadas.
    const existing: { key: string; savedAt: number }[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k || !k.startsWith(PREFIX) || k === key) continue;
      let savedAt = 0;
      try {
        const parsed = JSON.parse(storage.getItem(k) ?? "") as Partial<StoredEntry>;
        if (typeof parsed?.savedAt === "number") savedAt = parsed.savedAt;
      } catch {
        savedAt = 0;
      }
      existing.push({ key: k, savedAt });
    }
    existing.sort((a, b) => a.savedAt - b.savedAt);
    while (existing.length >= MAX_ENTRIES) {
      const oldest = existing.shift();
      if (oldest) storage.removeItem(oldest.key);
    }

    const entry: StoredEntry = { savedAt: now, data };
    storage.setItem(key, JSON.stringify(entry));
  } catch {
    // Modo privado ou cota cheia: segue normal sem cache.
  }
}

export function clearBeatbackCache(
  username: string,
  year = BEATBACK_YEAR,
  storage: Storage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(cacheKey(username, year));
  } catch {
    // Ignora falhas de acesso ao storage.
  }
}
