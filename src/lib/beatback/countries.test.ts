import { describe, expect, it } from "vitest";
import { computePassport, countryName, detectArtistCountry } from "./countries";

describe("beatback/countries", () => {
  it("identifica o país pelas tags de nacionalidade ou gênero nacional", () => {
    expect(detectArtistCountry("Gal Costa", [{ name: "mpb", count: 100 }, { name: "brazilian", count: 90 }])).toBe("BR");
    expect(detectArtistCountry("Anitta", [{ name: "pop brasileiro", count: 80 }, { name: "funk brasileiro", count: 60 }])).toBe("BR");
    expect(detectArtistCountry("Caetano Veloso", [{ name: "tropicália", count: 90 }])).toBe("BR");
    expect(detectArtistCountry("João Gomes", [{ name: "forró", count: 70 }, { name: "piseiro", count: 90 }])).toBe("BR");
    expect(detectArtistCountry("ROSALÍA", [{ name: "spanish", count: 80 }, { name: "pop", count: 100 }])).toBe("ES");
    expect(detectArtistCountry("Milo J", [{ name: "argentina", count: 70 }])).toBe("AR");
    expect(detectArtistCountry("NewJeans", [{ name: "k-pop", count: 100 }])).toBe("KR");
  });

  it("ignora tags fracas ou de homônimo conhecido (Marina Sena ≠ Grécia)", () => {
    expect(detectArtistCountry("Artista X", [{ name: "british", count: 5 }])).toBeNull();
    expect(
      detectArtistCountry("Marina Sena", [
        { name: "greek", count: 100 },
        { name: "mpb", count: 60 },
      ]),
    ).toBe("BR");
  });

  it("agrupa países por peso de plays e guarda o principal artista de cada país", () => {
    const passport = computePassport([
      { name: "Gal Costa", playcount: 500, tags: [{ name: "mpb", count: 100 }] },
      { name: "IZA", playcount: 200, tags: [{ name: "brazilian", count: 80 }] },
      { name: "ROSALÍA", playcount: 400, tags: [{ name: "spanish", count: 90 }] },
      { name: "Charli xcx", playcount: 350, tags: [{ name: "british", count: 85 }] },
      { name: "Sem País", playcount: 999, tags: [{ name: "pop", count: 100 }] },
    ]);

    expect(passport.totalCountries).toBe(3);
    expect(passport.countries).toEqual([
      { code: "BR", weight: 700, artistCount: 2, topArtist: "Gal Costa" },
      { code: "ES", weight: 400, artistCount: 1, topArtist: "ROSALÍA" },
      { code: "GB", weight: 350, artistCount: 1, topArtist: "Charli xcx" },
    ]);
    expect(countryName("BR", "pt-BR")).toBe("Brasil");
    expect(countryName("BR", "en-US")).toBe("Brazil");
  });
});

