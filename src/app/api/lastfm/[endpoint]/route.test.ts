import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { LastfmError } from "@/lib/lastfm/errors";
import { readBeatbackStream } from "@/lib/beatback/stream";
import type { BeatbackProgress } from "@/lib/beatback/loader";

const getUserInfoMock = vi.fn();
const getChartMock = vi.fn();
const getTrackInfoMock = vi.fn();
const getDeezerTrackCoverMock = vi.fn();
const searchAlbumsMock = vi.fn();
const findArtistAlbumMock = vi.fn();
const getDeezerAlbumCoverMock = vi.fn();
const getTrackProfileMock = vi.fn();
const getDeezerArtistPictureMock = vi.fn();
const getArtistCoverMock = vi.fn();
const getAlbumInfoMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/lastfm/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/lastfm/client")>("@/lib/lastfm/client");
  return {
    ...actual,
    getUserInfo: (...args: unknown[]) => getUserInfoMock(...args),
    getChart: (...args: unknown[]) => getChartMock(...args),
    getTrackInfo: (...args: unknown[]) => getTrackInfoMock(...args),
    searchAlbums: (...args: unknown[]) => searchAlbumsMock(...args),
    findArtistAlbum: (...args: unknown[]) => findArtistAlbumMock(...args),
    getTrackProfile: (...args: unknown[]) => getTrackProfileMock(...args),
    getArtistCover: (...args: unknown[]) => getArtistCoverMock(...args),
    getAlbumInfo: (...args: unknown[]) => getAlbumInfoMock(...args),
  };
});
vi.mock("@/lib/deezer-client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/deezer-client")>("@/lib/deezer-client");
  return {
    ...actual,
    getDeezerTrackCover: (...args: unknown[]) => getDeezerTrackCoverMock(...args),
    getDeezerAlbumCover: (...args: unknown[]) => getDeezerAlbumCoverMock(...args),
    getDeezerArtistPicture: (...args: unknown[]) => getDeezerArtistPictureMock(...args),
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
    searchAlbumsMock.mockReset();
    findArtistAlbumMock.mockReset().mockResolvedValue(null);
    getDeezerAlbumCoverMock.mockReset();
    getDeezerArtistPictureMock.mockReset().mockResolvedValue(null);
    getArtistCoverMock.mockReset().mockResolvedValue(null);
    getAlbumInfoMock.mockReset();
  });

  it("devolve 404 para endpoints fora da lista fechada (inclusive chaves de protótipo)", async () => {
    for (const bad of ["unknown", "constructor", "toString", "__proto__", ""]) {
      const res = await call(bad);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("images: devolve as fotos na ordem pedida, com a capa do Last.fm para quem não tem foto", async () => {
    getDeezerArtistPictureMock.mockImplementation(async (n: string) => (n === "Björk" ? "foto-bjork" : null));
    getArtistCoverMock.mockResolvedValue("capa-lastfm");
    const res = await call("images", "artist=Lorde&artist=Bj%C3%B6rk");
    expect(await res.json()).toEqual({ images: ["capa-lastfm", "foto-bjork"] });
    expect(res.headers.get("cache-control")).toContain("s-maxage=2592000");
  });

  it("images: com album, devolve as capas; item que falha vira null e a resposta não fica em cache", async () => {
    getDeezerAlbumCoverMock.mockResolvedValue("capa");
    getAlbumInfoMock.mockImplementation(async (_artist: string, album: string) => {
      if (album === "B") throw new LastfmError("LASTFM_DOWN");
      return { imageUrl: null, trackCount: null };
    });
    const res = await call("images", "artist=X&album=A&artist=Y&album=B");
    expect(await res.json()).toEqual({ images: ["capa", null] });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("images: recusa lote vazio, com mais de 10 ou com pares incompletos", async () => {
    const many = Array.from({ length: 11 }, (_, i) => `artist=A${i}`).join("&");
    for (const query of ["", many, "artist=A&artist=B&album=X", "artist=A&artist="]) {
      expect((await call("images", query)).status).toBe(400);
    }
  });

  it("roteia todos os endpoints aceitos e valida parâmetros obrigatórios com 400 BAD_REQUEST", async () => {
    const endpoints = [
      "user",
      "top",
      "scrobbles",
      "recent",
      "chart",
      "tags",
      "tag",
      "album",
      "album-search",
      "artist",
      "artist-stats",
      "artist-profile",
      "track-profile",
      "library",
      "album-profile",
      "album-tracks",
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

  it("fichas exigem artista e recusam mês anterior ou período inválido", async () => {
    expect((await call("artist-profile", "user=rj")).status).toBe(400);
    expect((await call("track-profile", "user=rj&artist=Kelela&track=Contact&from=10")).status).toBe(400);
    expect((await call("track-profile", "user=rj&artist=Kelela")).status).toBe(400);
    expect((await call("album-profile", "user=rj&artist=Kelela")).status).toBe(400);
    expect((await call("library", "user=rj&type=tracks&period=3month")).status).toBe(400);
    expect((await call("library", "user=rj&type=genres&period=overall")).status).toBe(400);
    expect((await call("library", "user=rj&type=tracks&period=overall&page=6")).status).toBe(400);
    expect((await call("library", "user=rj&type=tracks&period=lastMonth")).status).toBe(400);
    expect((await call("album-tracks", "user=rj&artist=Kelela&album=Raven&period=3month")).status).toBe(400);
  });

  it("ficha em partes: parte que falha vai como null e nada fica guardado na CDN nem no navegador", async () => {
    getTrackProfileMock.mockResolvedValue({
      profile: { track: "Contact", artist: "Kelela", userPlays: 10 },
      standings: Promise.reject(new LastfmError("RATE_LIMITED")),
    });
    const res = await call("track-profile", "user=rj&artist=Kelela&track=Contact");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    expect(lines[0]).toEqual({ part: "profile", data: { track: "Contact", artist: "Kelela", userPlays: 10 } });
    expect(lines).toContainEqual({ part: "standings", data: null });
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

  it("album-search recusa busca curta demais", async () => {
    for (const q of ["", "q=a", "q=%20%20"]) {
      const res = await call("album-search", q);
      expect(res.status).toBe(400);
    }
    expect(searchAlbumsMock).not.toHaveBeenCalled();
  });

  it("album-search normaliza a busca, completa capa faltante na Deezer e guarda 1 dia", async () => {
    searchAlbumsMock.mockResolvedValue([
      { album: "LUX", artist: "ROSALÍA", imageUrl: "https://lastfm.freetls.fastly.net/i/u/300x300/a.png" },
      { album: "Raro", artist: "Alguém", imageUrl: null },
    ]);
    getDeezerAlbumCoverMock.mockResolvedValue("https://cdn-images.dzcdn.net/images/cover/x/1000x1000.jpg");
    const res = await call("album-search", "q=%20LUX%20%20Rosal%C3%ADa%20");
    expect(res.status).toBe(200);
    expect(searchAlbumsMock).toHaveBeenCalledWith("lux rosalía");
    expect(getDeezerAlbumCoverMock).toHaveBeenCalledTimes(1);
    expect(getDeezerAlbumCoverMock).toHaveBeenCalledWith("Alguém", "Raro");
    const body = await res.json();
    expect(body.query).toBe("lux rosalía");
    expect(body.results[1].imageUrl).toBe("https://cdn-images.dzcdn.net/images/cover/x/1000x1000.jpg");
    expect(res.headers.get("cache-control")).toContain("s-maxage=86400");
  });

  it("album-search troca o disco sem capa pela grafia do artista que tem capa, sem ir à Deezer", async () => {
    searchAlbumsMock.mockResolvedValue([{ album: "Computaria SoundSystem", artist: "Marcelinho MeteBala", imageUrl: null }]);
    findArtistAlbumMock.mockResolvedValue({
      album: "Computaria Sound System",
      imageUrl: "https://lastfm.freetls.fastly.net/i/u/300x300/c.jpg",
    });
    const res = await call("album-search", "q=computaria%20soundsystem");
    expect(findArtistAlbumMock).toHaveBeenCalledWith("Marcelinho MeteBala", "Computaria SoundSystem");
    expect(getDeezerAlbumCoverMock).not.toHaveBeenCalled();
    expect((await res.json()).results).toEqual([
      {
        album: "Computaria Sound System",
        artist: "Marcelinho MeteBala",
        imageUrl: "https://lastfm.freetls.fastly.net/i/u/300x300/c.jpg",
      },
    ]);
  });

  it("album-search devolve o erro do Last.fm", async () => {
    searchAlbumsMock.mockRejectedValue(new LastfmError("RATE_LIMITED"));
    const res = await call("album-search", "q=lux");
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("RATE_LIMITED");
  });
});
