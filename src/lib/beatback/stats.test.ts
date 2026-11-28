import { describe, expect, it } from "vitest";
import { computeFullAlbumListens, computeRecordShelf } from "./stats";

describe("beatback/stats", () => {
  it("calcula quantas vezes o álbum foi ouvido inteiro (e devolve null sem faixas confiáveis)", () => {
    expect(computeFullAlbumListens(360, 15)).toBe(24);
    expect(computeFullAlbumListens(10, 12)).toBeNull(); // menos de 2 vezes inteiras
    expect(computeFullAlbumListens(120, 2)).toBeNull(); // single
    expect(computeFullAlbumListens(120, null)).toBeNull();
  });

  it("calcula Prateleira da Loja (Mainstream vs. Garimpo) e Achado da Caixa", () => {
    const shelf = computeRecordShelf([
      { rank: 1, name: "Charli xcx", playcount: 300, listeners: 3_979_840 },
      { rank: 2, name: "ROSALÍA", playcount: 250, listeners: 1_963_711 },
      { rank: 3, name: "Milo J", playcount: 200, listeners: 343_874 },
      { rank: 4, name: "BIA SOULL", playcount: 180, listeners: 72_374 },
    ]);
    expect(shelf).not.toBeNull();
    expect(shelf!.mainstreamPct + shelf!.undergroundPct).toBe(100);
    expect(shelf!.hiddenGem.name).toBe("BIA SOULL");
    expect(shelf!.globalGiant.name).toBe("Charli xcx");
    expect(shelf!.zone).toBe("center");

    const crate = computeRecordShelf([
      { rank: 1, name: "Banda Local A", playcount: 200, listeners: 9_000 },
      { rank: 2, name: "Banda Local B", playcount: 180, listeners: 14_000 },
      { rank: 3, name: "Banda Local C", playcount: 150, listeners: 22_000 },
    ]);
    expect(crate!.zone).toBe("crate");
    expect(crate!.undergroundPct).toBeGreaterThan(70);
  });
});
