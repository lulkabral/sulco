import { describe, expect, it } from "vitest";
import { albumTrackPlays, artistStanding, creditsArtist, enoughOfArtist, favoriteAlbums, favoriteTracks, heardTracks, looseTrackKey, itemsOfArtist, listenMinutes, previousMonth, profileTags, sameTrack, standingOf, trackKey } from "./artist-profile";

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
  it("conta a faixa com o artista creditado junto (dados reais de sarahweida, Lemonade)", () => {
    const hist = [
      { name: "Love Drought", artist: "Beyoncé", playcount: 71 },
      { name: "6 INCH (FEAT. THE WEEKND)", artist: "Beyoncé, The Weeknd", playcount: 60 },
      { name: "Pray You Catch Me", artist: "Beyoncé", playcount: 4 },
      { name: "Daddy Lessons", artist: "Beyoncé", playcount: 2 },
      { name: "Sandcastles", artist: "Beyoncé", playcount: 2 },
      { name: "FORWARD (FEAT. JAMES BLAKE)", artist: "Beyoncé, James Blake", playcount: 2 },
      { name: "Formation", artist: "Beyoncé", playcount: 1 },
      { name: "Hold Up", artist: "Beyoncé", playcount: 1 },
      { name: "Sorry", artist: "Beyoncé", playcount: 1 },
      { name: "Formation", artist: "Beyoncé • Da ordem aleatória inteligente", playcount: 1 },
      { name: "Don't Hurt Yourself (feat. Jack White)", artist: "Beyoncé, Jack White", playcount: 1 },
      { name: "FREEDOM (FEAT. KENDRICK LAMAR)", artist: "Beyoncé, Kendrick Lamar", playcount: 1 },
      { name: "Halo", artist: "Beyoncé, Outra Pessoa", playcount: 9 },
    ];
    const disc = ["Pray You Catch Me", "Hold Up", "Don't Hurt Yourself", "Sorry", "6 Inch", "Daddy Lessons", "Love Drought", "Sandcastles", "Forward", "Freedom", "All Night", "Formation", "Lemonade"].map((name) => ({ name }));
    const plays = albumTrackPlays(disc, hist, ["Beyoncé"], true);
    expect(plays).toEqual([4, 1, 1, 1, 60, 2, 71, 2, 2, 1, 0, 2, 0]);
    // A soma bate com os 147 plays do álbum no Last.fm.
    expect(plays.reduce<number>((a, b) => a + (b ?? 0), 0)).toBe(147);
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

describe("creditsArtist", () => {
  const isBey = creditsArtist(["Beyoncé"]);
  it("aceita o artista sozinho ou creditado junto", () => {
    for (const name of ["Beyoncé", "beyoncé", "Beyoncé, The Weeknd", "Beyoncé • X", "Beyoncé & JAY-Z", "Beyoncé feat. Shakira", "Beyoncé x Shakira", "Shakira, Beyoncé"]) {
      expect(isBey(name), name).toBe(true);
    }
  });
  it("não aceita nome que só começa igual", () => {
    expect(isBey("Beyoncé Tribute Band")).toBe(false);
    expect(isBey("Beyoncéx")).toBe(false);
    expect(isBey("The Weeknd")).toBe(false);
  });
  it("artista com separador no próprio nome", () => {
    const isEwf = creditsArtist(["Earth, Wind & Fire"]);
    expect(isEwf("Earth, Wind & Fire")).toBe(true);
    expect(isEwf("Earth, Wind & Fire, The Emotions")).toBe(true);
    expect(isEwf("Earth")).toBe(false);
  });
});

describe("heardTracks", () => {
  it("só as ouvidas, da mais ouvida para a menos, empate na ordem do disco", () => {
    const tracks = [
      { name: "Pray You Catch Me", plays: 4 },
      { name: "Hold Up", plays: 1 },
      { name: "6 Inch", plays: 60 },
      { name: "Love Drought", plays: 71 },
      { name: "All Night", plays: 0 },
      { name: "Sorry", plays: 1 },
      { name: "Sem dado", plays: null },
    ];
    expect(heardTracks(tracks).map((t) => [t.name, t.disc])).toEqual([
      ["Love Drought", 4],
      ["6 Inch", 3],
      ["Pray You Catch Me", 1],
      ["Hold Up", 2],
      ["Sorry", 6],
    ]);
  });
  it("ninguém ouviu: lista vazia", () => {
    expect(heardTracks([{ plays: 0 }, { plays: null }])).toEqual([]);
  });
});

describe("favoritas e tabela do artista a partir das listas da pessoa", () => {
  const tracks = [
    { name: "Contact", artist: "Kelela", playcount: 9 },
    { name: "Hentai", artist: "ROSALÍA", playcount: 8 },
    { name: "idea 1", artist: "kelela", playcount: 5 },
  ];

  it("favoritas na ordem da lista, só do artista", () => {
    expect(favoriteTracks(tracks, ["Kelela"])).toEqual([
      { name: "Contact", plays: 9 },
      { name: "idea 1", plays: 5 },
    ]);
    expect(favoriteAlbums([{ name: "Raven", artist: "Kelela", playcount: 3 }], ["Kelela"])).toEqual([
      { name: "Raven", plays: 3, imageUrl: null },
    ]);
  });

  it("para de ler quando tem itens que bastam ou quando a soma fecha", () => {
    expect(enoughOfArtist(["Kelela"], 2, null)(tracks)).toBe(true);
    expect(enoughOfArtist(["Kelela"], 10, 14)(tracks)).toBe(true);
    expect(enoughOfArtist(["Kelela"], 10, 15)(tracks)).toBe(false);
    expect(enoughOfArtist(["Kelela"], 10, null)(tracks)).toBe(false);
  });

  it("fora da lista: 0 só se ela está inteira; em Sempre, os plays vêm da ficha", () => {
    const items = [{ name: "ROSALÍA", playcount: 8 }];
    expect(artistStanding("7day", { items, complete: true }, ["Kelela"], 30)).toEqual({ period: "7day", plays: 0, rank: null });
    expect(artistStanding("7day", { items, complete: false }, ["Kelela"], 30)).toEqual({ period: "7day", plays: null, rank: null });
    expect(artistStanding("overall", { items, complete: false }, ["Kelela"], 30)).toEqual({ period: "overall", plays: 30, rank: null });
    expect(artistStanding("7day", { items, complete: true }, ["rosalía"], 30)).toEqual({ period: "7day", plays: 8, rank: 1 });
  });
});
