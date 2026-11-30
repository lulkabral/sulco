import { describe, expect, it } from "vitest";
import { computePassport, countryFromBio, countryName, detectArtistCountry } from "./countries";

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

  it("país pela primeira frase da biografia (textos reais do Last.fm)", () => {
    expect(countryFromBio("Madonna Louise Ciccone (born August 16, 1958) is an American singer, songwriter.", "Madonna")).toBe("US");
    expect(countryFromBio("Rosalia Vila Tobella, known mononymously as ROSALÍA is a Spanish singer and songwriter.", "ROSALÍA")).toBe("ES");
    expect(countryFromBio("Charlotte Emma Aitchison, known professionally as Charli xcx, is a British singer.", "Charli xcx")).toBe("GB");
    expect(
      countryFromBio("Maria da Graça (26 September 1945, Salvador, Brazil), best known as Gal Costa, was a popular Brazilian MPB singer.", "Gal Costa"),
    ).toBe("BR");
    expect(countryFromBio("Kimmo Huusko, better known as Huge L, is a rapper and producer from Vantaa, Finland.", "Huge L")).toBe("FI");
    expect(countryFromBio("Kelela Mizanekristos (born June 4, 1983) is an American singer. A second-generation Ethiopian American.", "Kelela")).toBe("US");
    expect(countryFromBio("Björk Guðmundsdóttir (born 21 November 1965) is an Icelandic singer.", "Björk")).toBe("IS");
    expect(countryFromBio('<a href="x">BTS</a> is a South Korean boy band.', "BTS")).toBe("KR");
  });

  it("biografia: não confunde o nome do artista nem expressões com gentílico", () => {
    // "Canada" está no nome; o país é a Escócia.
    expect(countryFromBio("Boards of Canada are a Scottish electronic music duo.", "Boards of Canada")).toBe("GB");
    expect(countryFromBio("X is a Latin American music project based in Miami.", "X")).toBeNull();
    // Sem a frase "é um(a) ...", não arrisca (biografias em português, homônimos).
    expect(countryFromBio("Bia Soull é uma jovem cantora e compositora, natural de Apucarana - Paraná.", "BIA SOULL")).toBeNull();
    expect(countryFromBio("There are many bands with the name Anguish.", "Anguish")).toBeNull();
    expect(countryFromBio("", "Ninguém")).toBeNull();
    expect(countryFromBio(null, "Ninguém")).toBeNull();
  });

  it("tag forte vale mais que a biografia; sem tag, a biografia entra; a base conta todos os plays", () => {
    const passport = computePassport([
      { name: "Madonna", playcount: 600, tags: [{ name: "american", count: 4 }], bioCountry: "US" },
      { name: "Gal Costa", playcount: 300, tags: [{ name: "brazilian", count: 49 }], bioCountry: "GB" },
      { name: "Sem País", playcount: 100, tags: [], bioCountry: null },
    ]);
    expect(passport.countries.map((c) => [c.code, c.weight])).toEqual([
      ["US", 600],
      ["BR", 300],
    ]);
    expect(passport.totalWeight).toBe(900);
    expect(passport.allWeight).toBe(1000);
  });
});
