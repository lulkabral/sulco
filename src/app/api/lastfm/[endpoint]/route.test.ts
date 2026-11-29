import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { LastfmError } from "@/lib/lastfm/errors";
import { readBeatbackStream } from "@/lib/beatback/stream";
import type { BeatbackProgress } from "@/lib/beatback/loader";

const getUserInfoMock = vi.fn();
const getChartMock = vi.fn();
const getTrackInfoMock = vi.fn();
const getDeezerTrackCoverMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/lastfm/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/lastfm/client")>("@/lib/lastfm/client");
  return {
    ...actual,
    getUserInfo: (...args: unknown[]) => getUserInfoMock(...args),
    getChart: (...args: unknown[]) => getChartMock(...args),
    getTrackInfo: (...args: unknown[]) => getTrackInfoMock(...args),
  };
});
vi.mock("@/lib/deezer-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/deezer-client")>("@/lib/deezer-client");
  return {
    ...actual,
    getDeezerTrackCover: (...args: unknown[]) => getDeezerTrackCoverMock(...args),
  };
});
vi.mock("@/lib/preview/server", () => ({
  PREVIEW_CACHE_SECONDS: 900,
  fetchDeezerPreview: vi.fn().mockResolvedValue(null),
}));

import { GET } from "./route";

function call(endpoint: string, query = "") {
  const url = `http://localhost:3000/api/lastfm/${endpoint}${query ? `?${query}` : ""}`;
  return GET(new NextRequest(url), { params: Promise.resolve({ endpoint }) });
}

describe("GET /api/lastfm/[endpoint]", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    getUserInfoMock.mockReset();
    getChartMock.mockReset();
    getTrackInfoMock.mockReset();
    getDeezerTrackCoverMock.mockReset();
  });

  it("devolve 404 para endpoints fora da lista fechada (inclusive chaves de protótipo)", async () => {
    for (const bad of ["unknown", "constructor", "toString", "__proto__", ""]) {
      const res = await call(bad);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("roteia todos os endpoints aceitos e valida parâmetros obrigatórios com 400 BAD_REQUEST", async () => {
    const endpoints = [
      "user",
      "top",
      "scrobbles",
      "chart",
      "tags",
      "tag",
      "album",
      "artist",
      "artist-stats",
      "track",
      "beatback",
    ];
    for (const ep of endpoints) {
      const res = await call(ep);
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error?: { code?: string } };
      expect(body.error?.code).toBe("BAD_REQUEST");
    }
  });

  it("aplica cache curto no navegador (max-age=300) nas respostas curtas", async () => {
    getUserInfoMock.mockResolvedValue({
      username: "rj",
      realName: null,
      imageUrl: null,
      playcount: 100,
      registeredAt: 1700000000,
      url: "https://www.last.fm/user/rj",
    });

    const res = await call("user", "user=rj");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("max-age=300");
    expect(res.headers.get("cache-control")).toContain("s-maxage=600");
  });

  it("beatback faz stream NDJSON com progresso e dados finais", async () => {
    getUserInfoMock.mockResolvedValue({
      username: "vazio",
      realName: null,
      imageUrl: null,
      playcount: 0,
      registeredAt: 1700000000,
      url: "https://www.last.fm/user/vazio",
    });
    getChartMock.mockResolvedValue({
      user: "vazio",
      type: "artists",
      from: 0,
      to: 0,
      totalPlays: 0,
      totalItems: 0,
      items: [],
    });

    const res = await call("beatback", "user=vazio");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/x-ndjson");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.body).not.toBeNull();

    const progress: BeatbackProgress[] = [];
    const data = await readBeatbackStream(res.body!, (p) => progress.push(p), new AbortController().signal);
    expect(data.empty).toBe(true);
    expect(data.user.username).toBe("vazio");
    expect(progress.length).toBeGreaterThan(0);
  });

  it("beatback propaga erro tipado do Last.fm pelo stream", async () => {
    getUserInfoMock.mockRejectedValue(new LastfmError("USER_NOT_FOUND"));
    getChartMock.mockRejectedValue(new LastfmError("USER_NOT_FOUND"));

    const res = await call("beatback", "user=naoexiste");
    expect(res.status).toBe(200);
    await expect(
      readBeatbackStream(res.body!, vi.fn(), new AbortController().signal),
    ).rejects.toMatchObject({ name: "BeatbackLoadError", code: "USER_NOT_FOUND" });
  });

  it("beatback respeita a trava de estreia em produção antes da hora", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-29T12:00:00Z"));
    try {
      const res = await call("beatback", "user=rj");
      expect(res.status).toBe(400);
      expect(getUserInfoMock).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("track com source=deezer busca direto na Deezer para recuperar capas quebradas", async () => {
    getDeezerTrackCoverMock.mockResolvedValue("https://cdn-images.dzcdn.net/images/cover/abcdef0123456789abcdef0123456789/500x500.jpg");
    const res = await call("track", "artist=Robyn&track=Talk%20to%20Me&source=deezer");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { imageUrl: string | null };
    expect(body.imageUrl).toContain("dzcdn.net");
    expect(getTrackInfoMock).not.toHaveBeenCalled();
  });

  it("track prioriza capa oficial estática da Deezer sobre capa do Last.fm (evita GIF servido em URL .png)", async () => {
    getTrackInfoMock.mockResolvedValue({
      imageUrl: "https://lastfm.freetls.fastly.net/i/u/300x300/1234567890abcdef.png",
      durationSec: 180,
      album: { title: "Addison", artist: "Addison Rae" },
    });
    getDeezerTrackCoverMock.mockResolvedValue("https://cdn-images.dzcdn.net/images/cover/11111111111111111111111111111111/500x500.jpg");
    const res = await call("track", "artist=Addison%20Rae&track=Fame%20Is%20a%20Gun");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { imageUrl: string | null };
    expect(body.imageUrl).toContain("dzcdn.net");
  });
});
