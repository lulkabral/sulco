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
  soundtrack: {
    firstPlay: null,
    loop: null,
    top1: null,
    artistTrack: null,
    albumTrack: null,
    hidden: null,
    variety: [],
  },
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
    year: 2026,
    artistListeners: [
      { name: "A", plays: 300, rank: 1, listeners: 2_000_000 },
      { name: "Raro", plays: 50, rank: 2, listeners: 900 },
    ],
    moments: null,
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

  it("selo de país usa todos os plays do top, não só os de país detectado", () => {
    // Caso real (luaulp, 30/11/2026): só 3 artistas com país; ROSALÍA passou de 30% dos detectados,
    // mas 10% do top. Não pode virar hispânico; o loop de 25 vezes manda (disco riscado).
    const real = {
      ...data,
      totals: { plays: 16_637, uniqueArtists: 583, uniqueAlbums: 1000, uniqueTracks: 1000 },
      passport: {
        countries: [
          { code: "BR", weight: 1275, artistCount: 2, topArtist: "Gal Costa" },
          { code: "ES", weight: 1000, artistCount: 1, topArtist: "ROSALÍA" },
          { code: "IS", weight: 969, artistCount: 1, topArtist: "Björk" },
        ],
        totalCountries: 3,
        totalWeight: 3244,
      },
      genres: [
        { name: "pop", weight: 4342, artists: [] },
        { name: "electronic", weight: 2051, artists: [] },
        { name: "rock", weight: 1142, artists: [] },
      ],
      artistListeners: [
        { name: "Madonna", plays: 1266, rank: 1, listeners: 5_936_582 },
        { name: "Gal Costa", plays: 1013, rank: 2, listeners: 954_503 },
        { name: "ROSALÍA", plays: 1000, rank: 3, listeners: 1_967_385 },
        { name: "Björk", plays: 969, rank: 4, listeners: 3_568_695 },
        { name: "Outros", plays: 5113, rank: 5, listeners: 3_000_000 },
      ],
      moments: { loop: { day: 0, title: "Índia", artist: "Gal Costa", times: 25, image: null }, night: { pct: 1, sample: 1200 }, perDay: 50, artistPhotos: {} },
    } as unknown as BeatbackData;
    expect(storyDataFrom(real, { pressing: "0001", coverColors: [] }).seal.id).toBe("riscado");
  });

  it("com os momentos do ano: primeiro play, loop, auge, desde, escondida e fotos do Deezer", () => {
    const withMoments = {
      ...data,
      moments: {
        firstPlay: { at: 100, title: "Song", artist: "A", image: null, replays: 39 },
        loop: { day: 200, title: "Song", artist: "A", times: 23, image: null },
        trackPeak: { day: 300, plays: 9 },
        artistSince: 400,
        hidden: { title: "Velha", artist: "B", image: null },
        night: { pct: 10, sample: 1000 },
        perDay: 3,
        artistPhotos: { A: "https://deezer/a.jpg", Raro: null },
        trackCover: "https://x/song.jpg",
      },
    } as BeatbackData;
    const d = storyDataFrom(withMoments, { pressing: "0001", coverColors: [] });
    expect(d.firstPlay).toEqual({ at: 100, track: { title: "Song", artist: "A", image: "https://x/song.jpg" }, replays: 39 });
    expect(d.loop?.times).toBe(23);
    expect(d.loop?.track.image).toBe("https://x/song.jpg");
    expect(d.trackPeak).toEqual({ day: 300, plays: 9 });
    expect(d.artistSince).toBe(400);
    expect(d.hidden?.track.title).toBe("Velha");
    expect(d.artists.map((a) => a.image)).toEqual(["https://deezer/a.jpg", null]);
    expect(d.tracks[0].image).toBe("https://x/song.jpg");
  });

  it("usa a capa complementar de cada música e preserva a imagem já conhecida", () => {
    const loaded = {
      ...data,
      topTracks: [
        { name: "One", artist: "A", playcount: 40, imageUrl: "https://x/known.jpg" },
        { name: "Two", artist: "B", playcount: 30, imageUrl: null },
        { name: "Three", artist: "C", playcount: 20, imageUrl: null },
      ],
      moments: {
        firstPlay: null, loop: null, trackPeak: null, artistSince: null, hidden: null,
        night: { pct: 0, sample: 0 }, perDay: 1, artistPhotos: {},
        trackCover: "https://x/first.jpg",
        trackCovers: ["https://x/first.jpg", "https://x/second.jpg", null],
      },
    } as BeatbackData;
    const story = storyDataFrom(loaded, { pressing: "0001", coverColors: [] });
    expect(story.tracks.map((track) => track.image)).toEqual([
      "https://x/known.jpg", "https://x/second.jpg", null,
    ]);
  });

  it("não arredonda para 0% quando há país brasileiro (ou qualquer carimbo) com poucos plays", () => {
    const tinyBr = {
      ...data,
      passport: {
        countries: [
          { code: "KR", weight: 995, artistCount: 4, topArtist: "aespa" },
          { code: "GB", weight: 3, artistCount: 1, topArtist: "Charli" },
          { code: "BR", weight: 2, artistCount: 1, topArtist: "Anitta" },
        ],
        totalCountries: 3,
        totalWeight: 1000,
      },
    } as BeatbackData;
    const story = storyDataFrom(tinyBr, { pressing: "0001", coverColors: [] });
    expect(story.passport?.homePct).toBe(1);
    expect(story.passport?.countries.every((c) => c.pct >= 1)).toBe(true);
  });

  it("prefere capa estática no lugar de GIF animado vindo do Last.fm", () => {
    const withGif = {
      ...data,
      topTracks: [{ name: "Fame is a Gun", artist: "Addison Rae", playcount: 90, imageUrl: "https://lastfm.freetls.fastly.net/i/u/300x300/anim.gif" }],
      moments: {
        firstPlay: null, loop: null, trackPeak: null, artistSince: null, hidden: null,
        night: { pct: 0, sample: 0 }, perDay: 1, artistPhotos: {},
        trackCover: "https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg",
        trackCovers: ["https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg"],
      },
    } as BeatbackData;
    const story = storyDataFrom(withGif, { pressing: "0001", coverColors: [] });
    expect(story.tracks[0].image).toBe("https://cdn-images.dzcdn.net/images/cover/abc/500x500.jpg");
  });
});
