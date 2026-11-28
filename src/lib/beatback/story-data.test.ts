import { describe, expect, it } from "vitest";
import type { BeatbackData } from "./loader";
import { availableScenes, storyDataFrom, type StoryData } from "./story-data";

const full: StoryData = {
  username: "ana",
  pressing: "0417",
  firstPlay: { at: 1767233640, track: { title: "Mr. Brightside", artist: "The Killers" }, replays: 31 },
  total: { plays: 2638, minutes: 8929 },
  loop: { day: 1772539200, track: { title: "Basket Case", artist: "Green Day" }, times: 23 },
  passport: {
    total: 14,
    countries: [
      { code: "BR", pct: 38, topArtist: "x" },
      { code: "US", pct: 29, topArtist: "y" },
      { code: "KR", pct: 4, topArtist: "PSY" },
    ],
    home: "BR",
    homePct: 38,
    surprise: "KR",
  },
  genres: [
    { name: "rock", pct: 41 },
    { name: "punk", pct: 18 },
    { name: "alternative", pct: 14 },
  ],
  cult: { artist: "Ventre", listeners: 4312, image: null },
  seal: { id: "cult", args: ["4312"] },
  coverColors: [],
  nowPlaying: [],
  tracks: Array.from({ length: 5 }, (_, i) => ({ title: `t${i}`, artist: "a", plays: 10 - i })),
  trackPeak: null,
  artists: Array.from({ length: 5 }, (_, i) => ({ name: `a${i}`, plays: 10 - i, image: null })),
  artistSince: null,
  albums: Array.from({ length: 5 }, (_, i) => ({ name: `al${i}`, artist: "a", image: null })),
  colors: { track: null, artist: null },
  hidden: { track: { title: "Feel Good Inc.", artist: "Gorillaz" } },
};

describe("availableScenes", () => {
  it("com todos os dados, o roteiro inteiro", () => {
    expect(availableScenes(full)).toHaveLength(18);
    expect(availableScenes({ ...full, hidden: null })).not.toContain("escondida");
  });
  it("lado B: pula listas com menos de 5 e o palpite com menos de 3 artistas", () => {
    const ids = availableScenes({ ...full, tracks: full.tracks.slice(0, 4), artists: full.artists.slice(0, 2), albums: [] });
    for (const id of ["top", "palpite", "escalacao", "estante"]) expect(ids).not.toContain(id);
    for (const id of ["musica", "artista", "cores", "fim"]) expect(ids).toContain(id);
  });
  it("pula pelas regras da seção 4", () => {
    const ids = availableScenes({
      ...full,
      firstPlay: null,
      loop: { ...full.loop!, times: 4 },
      passport: { ...full.passport!, total: 2 },
      genres: full.genres.slice(0, 2),
      cult: null,
    });
    for (const id of ["primeira", "loop", "passaporte", "generos", "cult"]) expect(ids).not.toContain(id);
    expect(ids).toContain("total");
    expect(ids).toContain("virar");
  });
});

describe("storyDataFrom", () => {
  const data = {
    user: { username: "ana" },
    totals: { plays: 1000 },
    topTracks: [{ name: "Song", artist: "A", playcount: 40, imageUrl: null }],
    topAlbums: [{ name: "Disco", artist: "A", playcount: 30, imageUrl: "https://x/d.jpg" }],
    minutes: 3000,
    topArtists: [
      { name: "A", playcount: 300, imageUrl: null },
      { name: "Raro", playcount: 50, imageUrl: "https://x/raro.jpg" },
    ],
    recordShelf: { hiddenGem: { name: "Raro", rank: 2, playcount: 50, listeners: 900 } },
    passport: {
      countries: [
        { code: "US", weight: 500, artistCount: 3, topArtist: "A" },
        { code: "BR", weight: 300, artistCount: 2, topArtist: "B" },
        { code: "JP", weight: 50, artistCount: 1, topArtist: "C" },
      ],
      totalCountries: 3,
      totalWeight: 1000,
    },
    genres: [
      { name: "rock", weight: 60, artists: [] },
      { name: "pop", weight: 40, artists: [] },
    ],
    previews: [{ title: "Song", artist: "A", previewUrl: "", link: null }],
  } as unknown as BeatbackData;

  it("põe a casa primeiro, calcula as partes e o carimbo inesperado", () => {
    const d = storyDataFrom(data, { pressing: "0001", coverColors: [] });
    expect(d.passport?.countries.map((c) => c.code)).toEqual(["BR", "US", "JP"]);
    expect(d.passport?.homePct).toBe(30);
    expect(d.passport?.surprise).toBe("JP");
    expect(d.genres).toEqual([
      { name: "rock", pct: 60 },
      { name: "pop", pct: 40 },
    ]);
  });
  it("o artista raro vira o cult, com foto; sem dados novos, primeira e loop ficam null", () => {
    const d = storyDataFrom(data, { pressing: "0001", coverColors: [] });
    expect(d.cult).toEqual({ artist: "Raro", listeners: 900, image: "https://x/raro.jpg" });
    expect(d.seal.id).toBe("cult");
    expect(d.firstPlay).toBeNull();
    expect(d.loop).toBeNull();
    expect(d.nowPlaying).toEqual(["Song · A"]);
  });
});
