import { describe, expect, it } from "vitest";
import {
  classifyColorMood,
  computeEqualizerAndArchetype,
  computeFullAlbumListens,
  computeObsessions,
  computeQuarters,
  computeRecordShelf,
  computeVinylStack,
  computeYearDuel,
} from "./stats";

describe("beatback/stats", () => {
  it("calcula a Pilha Física de Vinis em LPs, altura, peso e faixa divertida", () => {
    const stack = computeVinylStack(21_000);
    expect(stack.lps).toBe(500);
    expect(stack.heightCm).toBe(150);
    expect(stack.heightMeters).toBe(1.5);
    expect(stack.weightKg).toBe(90);
    expect(stack.tier).toBe("person");

    expect(computeVinylStack(800).tier).toBe("desk");
    expect(computeVinylStack(42_000).tier).toBe("ceiling");
  });

  it("calcula quantas vezes o álbum foi ouvido inteiro (e devolve null sem faixas confiáveis)", () => {
    expect(computeFullAlbumListens(360, 15)).toBe(24);
    expect(computeFullAlbumListens(10, 12)).toBeNull(); // menos de 2 vezes inteiras
    expect(computeFullAlbumListens(120, 2)).toBeNull(); // single
    expect(computeFullAlbumListens(120, null)).toBeNull();
  });

  it("classifica clima cromático das capas e extrai cores distintas para o vinil splatter", () => {
    const nocturnal = classifyColorMood([
      { r: 18, g: 22, b: 34 },
      { r: 35, g: 16, b: 48 },
      { r: 15, g: 40, b: 42 },
    ]);
    expect(nocturnal.mood).toBe("nocturnal");
    expect(nocturnal.swatches.length).toBeGreaterThanOrEqual(2);

    const mono = classifyColorMood([
      { r: 180, g: 180, b: 180 },
      { r: 60, g: 62, b: 61 },
      { r: 220, g: 220, b: 218 },
    ]);
    expect(mono.mood).toBe("monochrome");

    const solar = classifyColorMood([
      { r: 235, g: 155, b: 45 },
      { r: 220, g: 90, b: 50 },
      { r: 245, g: 195, b: 85 },
    ]);
    expect(solar.mood).toBe("solar");
  });

  it("calcula discos proporcionais de obsessão e '1 em cada X músicas'", () => {
    const obs = computeObsessions(
      [
        { name: "Madonna", playcount: 250 },
        { name: "Gal Costa", playcount: 100 },
        { name: "Milo J", playcount: 50 },
      ],
      1000,
    );
    expect(obs.oneInEvery).toBe(4);
    expect(obs.discs[0].scale).toBe(1);
    expect(obs.discs[1].scale).toBeLessThan(1);
    expect(obs.discs[2].scale).toBeLessThan(obs.discs[1].scale);
    expect(obs.top5Share).toBeCloseTo(0.4);
  });

  it("identifica trimestre recorde e trajetória ao longo das 4 fases", () => {
    const shifted = computeQuarters([
      { id: "q1", totalPlays: 1453, topArtist: { name: "Slayyyter", playcount: 74 }, topAlbum: null },
      { id: "q2", totalPlays: 3275, topArtist: { name: "Madonna", playcount: 247 }, topAlbum: null },
      { id: "q3", totalPlays: 9550, topArtist: { name: "Gal Costa", playcount: 979 }, topAlbum: null },
      { id: "q4", totalPlays: 1838, topArtist: { name: "Milo J", playcount: 301 }, topAlbum: null },
    ]);
    expect(shifted.peak).toBe("q3");
    expect(shifted.trajectory).toBe("shifted");
    expect(shifted.quarters[2].isPeak).toBe(true);
    expect(shifted.quarters[2].intensity).toBe(1);

    const steady = computeQuarters([
      { id: "q1", totalPlays: 500, topArtist: { name: "ROSALÍA", playcount: 100 }, topAlbum: null },
      { id: "q2", totalPlays: 600, topArtist: { name: "ROSALÍA", playcount: 120 }, topAlbum: null },
      { id: "q3", totalPlays: 700, topArtist: { name: "ROSALÍA", playcount: 140 }, topAlbum: null },
      { id: "q4", totalPlays: 400, topArtist: { name: "IZA", playcount: 80 }, topAlbum: null },
    ]);
    expect(steady.trajectory).toBe("steady");
  });

  it("calcula Duelo 2025 -> 2026 com Passagem de Bastão, Estreia do Ano e quem você superou", () => {
    const duel = computeYearDuel(
      [
        { name: "Madonna", playcount: 1264 },
        { name: "Milo J", playcount: 450 },
        { name: "Gal Costa", playcount: 400 },
      ],
      16116,
      [
        { name: "Bad Bunny", playcount: 353 },
        { name: "Madonna", playcount: 200 },
        { name: "Gal Costa", playcount: 180 },
      ],
      7067,
    );
    expect(duel).not.toBeNull();
    expect(duel!.deltaPct).toBe(128);
    expect(duel!.crown).toEqual({
      type: "handoff",
      fromArtist: "Bad Bunny",
      toArtist: "Madonna",
      plays2025: 353,
      plays2026: 1264,
    });
    expect(duel!.breakout).toEqual({
      name: "Milo J",
      rank2026: 2,
      plays2026: 450,
      rank2025: null,
    });
    expect(duel!.movedOn).toEqual({
      name: "Bad Bunny",
      rank2025: 1,
      plays2025: 353,
      rank2026: null,
      plays2026: 0,
    });
  });

  it("devolve null no Duelo para contas criadas em 2026 (sem 2025)", () => {
    expect(computeYearDuel([{ name: "IZA", playcount: 100 }], 500, [], 0)).toBeNull();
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

  it("gera barras do equalizador e escolhe arquétipo coerente", () => {
    const superfan = computeEqualizerAndArchetype({
      totalPlays: 5000,
      uniqueArtists: 120,
      top1Share: 0.24,
      top5Share: 0.62,
      top5AlbumPlays: 1200,
      top5TrackPlays: 400,
      undergroundPct: 30,
      newArtistsPct: 20,
      trajectory: "steady",
      loyalCrown: true,
    });
    expect(superfan.archetype).toBe("superfan");
    expect(superfan.bars.obsession).toBe(100);

    const digger = computeEqualizerAndArchetype({
      totalPlays: 6000,
      uniqueArtists: 500,
      top1Share: 0.05,
      top5Share: 0.18,
      top5AlbumPlays: 600,
      top5TrackPlays: 350,
      undergroundPct: 78,
      newArtistsPct: 65,
      trajectory: "varied",
      loyalCrown: false,
    });
    expect(digger.archetype).toBe("crate_digger");
  });
});
