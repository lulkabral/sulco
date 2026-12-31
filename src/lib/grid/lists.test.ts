import { describe, expect, it } from "vitest";
import { gridLists } from "./lists";

const album = (n: number) => ({
  name: `Disco ${n}`,
  artist: `Artista ${n}`,
  playcount: 100 - n,
  imageUrl: n === 0 ? "https://lastfm-img.freetls.fastly.net/i/u/300x300/a.jpg" : null,
});

describe("gridLists", () => {
  it("corta álbuns e artistas em 100, o tamanho da 10x10", () => {
    const albums = Array.from({ length: 120 }, (_, i) => album(i));
    const artists = Array.from({ length: 120 }, (_, i) => ({ name: `Artista ${i}`, playcount: 100 - i }));
    const lists = gridLists(albums, artists, []);
    expect(lists.albums).toHaveLength(100);
    expect(lists.artists).toHaveLength(100);
  });

  it("o artista vai sem segunda linha, com a busca da foto e a capa do disco como reserva", () => {
    const { artists } = gridLists([album(0)], [{ name: "Artista 0", playcount: 7 }], []);
    expect(artists[0]).toEqual({
      name: "Artista 0",
      artist: "",
      playcount: 7,
      imageUrl: null,
      lookup: { type: "artist", artist: "Artista 0", name: "Artista 0", fallbackUrl: album(0).imageUrl },
    });
  });
});
