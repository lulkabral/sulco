import { describe, expect, it } from "vitest";
import { albumShareOfArtist } from "./album-share";

const artists = [
  { name: "Nine Inch Nails", playcount: 101 },
  { name: "The Marías", playcount: 85 },
];

describe("albumShareOfArtist", () => {
  it("divide os plays do álbum pelos do artista", () => {
    const share = albumShareOfArtist({ name: "Nine Inch Noize", artist: "Nine Inch Nails", playcount: 79 }, artists);
    expect(share?.pct).toBe(78);
    expect(share?.fraction).toBeCloseTo(79 / 101);
  });

  it("ignora maiúsculas no nome do artista", () => {
    expect(albumShareOfArtist({ name: "Submarine", artist: "the marías", playcount: 85 }, artists)?.pct).toBe(100);
  });

  it("devolve null sem o artista na lista", () => {
    expect(albumShareOfArtist({ name: "ZAZA", artist: "IZA", playcount: 62 }, artists)).toBeNull();
  });

  it("devolve null quando o álbum tem mais plays que o artista", () => {
    expect(albumShareOfArtist({ name: "X", artist: "The Marías", playcount: 90 }, artists)).toBeNull();
  });

  it("nunca mostra 0%", () => {
    expect(albumShareOfArtist({ name: "X", artist: "Nine Inch Nails", playcount: 0 }, artists)).toBeNull();
    expect(albumShareOfArtist({ name: "X", artist: "A", playcount: 1 }, [{ name: "A", playcount: 500 }])?.pct).toBe(1);
  });
});
