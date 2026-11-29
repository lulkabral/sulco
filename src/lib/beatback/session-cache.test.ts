import { describe, expect, it } from "vitest";
import type { BeatbackData } from "./loader";
import { BEATBACK_SESSION_TTL_MS, clearBeatbackCache, readBeatbackCache, writeBeatbackCache } from "./session-cache";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

const sample = (username: string, empty = false) =>
  ({ year: 2026, empty, user: { username }, topArtists: [], topAlbums: [], topTracks: [] }) as unknown as BeatbackData;

describe("beatback/session-cache", () => {
  it("salva e lê o Beatback dentro do prazo (ignorando maiúsculas no username)", () => {
    const store = memoryStorage();
    const t0 = 1_000_000;
    writeBeatbackCache("LuanPC", sample("LuanPC"), 2026, t0, store);
    expect(readBeatbackCache("luanpc", 2026, t0 + 60_000, store)).toEqual(sample("LuanPC"));
  });

  it("expira após BEATBACK_SESSION_TTL_MS e limpa a entrada", () => {
    const store = memoryStorage();
    const t0 = 1_000_000;
    writeBeatbackCache("rj", sample("rj"), 2026, t0, store);
    expect(readBeatbackCache("rj", 2026, t0 + BEATBACK_SESSION_TTL_MS + 1, store)).toBeNull();
    expect(store.length).toBe(0);
  });

  it("não guarda perfis vazios e permite limpar no tentar de novo", () => {
    const store = memoryStorage();
    writeBeatbackCache("vazio", sample("vazio", true), 2026, 1000, store);
    expect(store.length).toBe(0);

    writeBeatbackCache("rj", sample("rj"), 2026, 1000, store);
    clearBeatbackCache("rj", 2026, store);
    expect(readBeatbackCache("rj", 2026, 1000, store)).toBeNull();
  });

  it("mantém no máximo 3 perfis removendo o mais antigo", () => {
    const store = memoryStorage();
    writeBeatbackCache("u1", sample("u1"), 2026, 100, store);
    writeBeatbackCache("u2", sample("u2"), 2026, 200, store);
    writeBeatbackCache("u3", sample("u3"), 2026, 300, store);
    writeBeatbackCache("u4", sample("u4"), 2026, 400, store);

    expect(store.length).toBe(3);
    expect(readBeatbackCache("u1", 2026, 500, store)).toBeNull();
    expect(readBeatbackCache("u2", 2026, 500, store)).not.toBeNull();
    expect(readBeatbackCache("u4", 2026, 500, store)).not.toBeNull();
  });
});
