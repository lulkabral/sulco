import { describe, expect, it } from "vitest";
import { albumTrackPlays, looseTrackKey, itemsOfArtist, listenMinutes, previousMonth, profileTags, sameTrack, standingOf, trackKey } from "./artist-profile";

const artists = [
  { name: "ROSALÍA", playcount: 120 },
  { name: "Kelela", playcount: 90 },
  { name: "Ayra Starr", playcount: 74 },
];

describe("standingOf", () => {
  it("acha a posição e os plays, ignorando maiúsculas", () => {
    expect(standingOf(artists, true, ["ayra starr"])).toEqual({ plays: 74, rank: 3 });
  });
  it("aceita o nome autocorrigido", () => {
    expect(standingOf(artists, false, ["Rosalia", "ROSALÍA"])).toEqual({ plays: 120, rank: 1 });
  });
  it("fora de uma lista completa: não ouviu", () => {
    expect(standingOf(artists, true, ["Björk"])).toEqual({ plays: 0, rank: null });
  });
  it("fora de uma lista cortada: não dá para saber", () => {
    expect(standingOf(artists, false, ["Björk"])).toEqual({ plays: null, rank: null });
  });
});

describe("itemsOfArtist", () => {
  const tracks = [
    { name: "Rush", artist: "Ayra Starr", playcount: 47 },
    { name: "Despechá", artist: "ROSALÍA", playcount: 40 },
    { name: "Woman Commando", artist: "ayra starr", playcount: 30 },
    { name: "Bloody Samaritan", artist: "Ayra Starr", playcount: 0 },
  ];
  it("filtra pelo artista, na ordem, sem plays zerados", () => {
    expect(itemsOfArtist(tracks, ["Ayra Starr"], 10).map((t) => t.name)).toEqual(["Rush", "Woman Commando"]);
  });
  it("respeita o máximo", () => {
    expect(itemsOfArtist(tracks, ["Ayra Starr"], 1)).toHaveLength(1);
  });
});

describe("profileTags", () => {
  it("tira o nome do artista, 'seen live' e repetidas, até 4", () => {
    expect(profileTags(["RnB", "Ayra Starr", "seen live", "rnb", "afrobeats", "soul", "pop", "benin"], ["Ayra Starr"])).toEqual([
      "rnb",
      "afrobeats",
      "soul",
      "pop",
    ]);
  });
});

describe("profileTags com marcações pessoais", () => {
  it("tira tags com números, compridas ou que começam com 'the'", () => {
    expect(
      profileTags(["wsum 91.7 fm madison", "breakbeat", "the flower garden", "2-step", "songs i love so much", "ambient"], []),
    ).toEqual(["breakbeat", "ambient"]);
  });
});

describe("previousMonth", () => {
  it("dezembro -> novembro inteiro", () => {
    const m = previousMonth(new Date(2026, 11, 5, 10));
    expect([m.year, m.month]).toEqual([2026, 10]);
    expect(m.from).toBe(new Date(2026, 10, 1).getTime() / 1000);
    expect(m.to).toBe(new Date(2026, 11, 1).getTime() / 1000 - 1);
  });
  it("janeiro -> dezembro do ano anterior", () => {
    const m = previousMonth(new Date(2027, 0, 15));
    expect([m.year, m.month]).toEqual([2026, 11]);
  });
});

describe("standingOf com música", () => {
  const tracks = [
    { name: "Rush", artist: "Ayra Starr", playcount: 47 },
    { name: "Rush", artist: "Troye Sivan", playcount: 20 },
  ];
  it("só conta a música do artista certo", () => {
    expect(standingOf(tracks, true, sameTrack(["rush"], ["Troye Sivan"]))).toEqual({ plays: 20, rank: 2 });
  });
});

describe("listenMinutes", () => {
  it("plays vezes duração, em minutos", () => {
    expect(listenMinutes(47, 185)).toBe(145);
  });
  it("sem duração ou sem plays: null", () => {
    expect(listenMinutes(47, null)).toBeNull();
    expect(listenMinutes(0, 185)).toBeNull();
  });
});

describe("trackKey", () => {
  it("ignora maiúsculas e participações", () => {
    expect(trackKey("Woman Commando (feat. Anitta & Coco Jones)")).toBe("woman commando");
    expect(trackKey("Gimme Dat [ft. Wizkid]")).toBe("gimme dat");
    expect(trackKey("Rush - feat. Someone")).toBe("rush");
    expect(trackKey("Who’s Dat Girl")).toBe(trackKey("Who's Dat Girl"));
  });
  it("mantém parênteses que não são participação", () => {
    expect(trackKey("Goodbye (Warm Up)")).toBe("goodbye (warm up)");
  });
});

describe("albumTrackPlays", () => {
  const user = [
    { name: "Rush", artist: "Ayra Starr", playcount: 47 },
    { name: "Woman Commando (feat. Anitta & Coco Jones)", artist: "Ayra Starr", playcount: 30 },
    { name: "Rush", artist: "Troye Sivan", playcount: 99 },
  ];
  const album = [{ name: "Commas" }, { name: "Rush" }, { name: "Woman Commando" }];
  it("acha os plays de cada faixa do disco, só do artista", () => {
    expect(albumTrackPlays(album, user, ["Ayra Starr"], false)).toEqual([null, 47, 30]);
  });
  it("com o top completo, faixa fora dele é 0", () => {
    expect(albumTrackPlays(album, user, ["Ayra Starr"], true)).toEqual([0, 47, 30]);
  });
  it("acha a faixa escrita de outro jeito no histórico (dados reais de luaulp)", () => {
    const hist = [
      { name: "PIENSO EN TU MIRÁ - Cap.3: Celos", artist: "ROSALÍA", playcount: 91 },
      { name: "DI MI NOMBRE - Cap.8: Éxtasis", artist: "ROSALÍA", playcount: 30 },
      { name: "Mio Cristo Piange Diamanti", artist: "ROSALÍA", playcount: 23 },
      { name: "Dios Es Un Stalker", artist: "ROSALÍA", playcount: 61 },
    ];
    const disc = [
      { name: "PIENSO EN TU MIRÁ (Cap.3: Celos)" },
      { name: "DI MI NOMBRE (Cap.8: Éxtasis)" },
      { name: "Mio Cristo" },
      { name: "Dios Es Un Stalker (versión Francotiradora)" },
    ];
    expect(albumTrackPlays(disc, hist, ["ROSALÍA"], true)).toEqual([91, 30, 23, 61]);
  });
  it("versão e original no mesmo disco: cada música do histórico conta uma vez", () => {
    const hist = [
      { name: "Hot Body", artist: "Ayra Starr", playcount: 8 },
      { name: "Hot Body (feat. Danny Ocean) - Remix", artist: "Ayra Starr", playcount: 1 },
      { name: "Who's Dat Girl (feat. Rema)", artist: "Ayra Starr", playcount: 2 },
    ];
    const disc = [{ name: "Hot Body" }, { name: "Who’s Dat Girl" }, { name: "Hot Body (Remix)" }, { name: "Heaven Baby" }];
    expect(albumTrackPlays(disc, hist, ["Ayra Starr"], true)).toEqual([8, 2, 1, 0]);
  });
  it("não junta por uma palavra só", () => {
    const hist = [{ name: "Love Song", artist: "X", playcount: 9 }];
    expect(albumTrackPlays([{ name: "Love" }], hist, ["X"], true)).toEqual([0]);
  });
});

describe("looseTrackKey", () => {
  it("trata traço, parênteses e colchetes do mesmo jeito", () => {
    expect(looseTrackKey("MALAMENTE - Cap.1: Augurio")).toBe(looseTrackKey("MALAMENTE (Cap.1: Augurio)"));
    expect(looseTrackKey("Hot Body [Remix]")).toBe("hot body remix");
  });
});
