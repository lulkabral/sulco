import { describe, expect, it } from "vitest";
import { cardForScene, storyScenesFor } from "./story-scenes";

const full = {
  hasQuarters: true,
  hasDuel: true,
  hasGenres: true,
  hasArtist: true,
  topArtistsCount: 5,
  hasAlbum: true,
  topTracksCount: 5,
};

describe("storyScenesFor", () => {
  it("com tudo, são 12 cenas com o artista e o álbum perto do fim", () => {
    expect(storyScenesFor(full)).toEqual([
      "opening",
      "total",
      "quarters",
      "stack",
      "duel",
      "dna",
      "genres",
      "artist",
      "topArtists",
      "album",
      "topTracks",
      "backsleeve",
    ]);
  });

  it("conta nova (sem 2025) e com pouca coisa pula as cenas vazias", () => {
    const scenes = storyScenesFor({ ...full, hasDuel: false, hasGenres: false, topArtistsCount: 2, topTracksCount: 1, hasAlbum: false });
    expect(scenes).not.toContain("duel");
    expect(scenes).not.toContain("genres");
    expect(scenes).not.toContain("topArtists");
    expect(scenes).not.toContain("topTracks");
    expect(scenes).not.toContain("album");
    expect(scenes[0]).toBe("opening");
    expect(scenes.at(-1)).toBe("backsleeve");
  });
});

describe("cardForScene", () => {
  it("cada cena baixa o cartão que combina com ela", () => {
    expect(cardForScene("total")).toBe("stack");
    expect(cardForScene("quarters")).toBe("quarters");
    expect(cardForScene("album")).toBe("pressing");
    expect(cardForScene("topTracks")).toBe("backsleeve");
    expect(cardForScene(undefined)).toBe("backsleeve");
  });
});
