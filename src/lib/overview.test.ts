import { describe, expect, it } from "vitest";
import type { Scrobble } from "@/lib/lastfm/types";
import {
  buildHighlights,
  countByDay,
  countByHour,
  dayIndexOf,
  dayStarts,
  fitsDayByDay,
  itemStats,
  matchAlbum,
  matchArtist,
  matchTrack,
  onRepeat,
  peakIndex,
  scrobblesOfDay,
  sharePct,
} from "./overview";

/** Momento local (fuso de quem roda o teste), em segundos. */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime() / 1000;
const s = (artist: string, name: string, playedAt: number, album = ""): Scrobble => ({
  artist,
  name,
  album,
  playedAt,
  url: "",
  imageUrl: null,
});

describe("dias do período", () => {
  it("lista a meia-noite de cada dia, do primeiro ao último", () => {
    const starts = dayStarts(at(2026, 11, 28, 15), at(2026, 12, 2, 9));
    expect(starts).toEqual([at(2026, 11, 28, 0), at(2026, 11, 29, 0), at(2026, 11, 30, 0), at(2026, 12, 1, 0), at(2026, 12, 2, 0)]);
  });

  it("acha o dia de cada momento", () => {
    const starts = dayStarts(at(2026, 12, 1), at(2026, 12, 3));
    expect(dayIndexOf(starts, at(2026, 12, 1, 0, 0))).toBe(0);
    expect(dayIndexOf(starts, at(2026, 12, 2, 23, 59))).toBe(1);
    expect(dayIndexOf(starts, at(2026, 12, 3, 8))).toBe(2);
    expect(dayIndexOf(starts, at(2026, 11, 30, 23))).toBe(-1);
  });

  it("só conta dia a dia até 31 dias", () => {
    expect(fitsDayByDay({ from: 0, to: 30 * 86_400 })).toBe(true);
    expect(fitsDayByDay({ from: 0, to: 31 * 86_400 })).toBe(true);
    expect(fitsDayByDay({ from: 0, to: 33 * 86_400 })).toBe(false);
  });
});

describe("contagens", () => {
  const starts = dayStarts(at(2026, 12, 1), at(2026, 12, 3));
  const list = [
    s("A", "x", at(2026, 12, 1, 9)),
    s("A", "x", at(2026, 12, 1, 9, 30)),
    s("B", "y", at(2026, 12, 3, 22)),
  ];

  it("por dia, com e sem filtro", () => {
    expect(countByDay(list, starts)).toEqual([2, 0, 1]);
    expect(countByDay(list, starts, matchArtist("b"))).toEqual([0, 0, 1]);
  });

  it("por hora", () => {
    const hours = countByHour(list);
    expect(hours[9]).toBe(2);
    expect(hours[22]).toBe(1);
    expect(hours.reduce((a, b) => a + b)).toBe(3);
  });

  it("maior valor e porcentagem", () => {
    expect(peakIndex([0, 3, 5, 5])).toBe(2);
    expect(peakIndex([0, 0])).toBe(-1);
    expect(sharePct(15, 100)).toBe(15);
    expect(sharePct(1, 0)).toBe(0);
  });
});

describe("ficha de um item", () => {
  const starts = dayStarts(at(2026, 12, 1), at(2026, 12, 3));
  const list = [
    s("Rosalía", "Con Altura", at(2026, 12, 1, 10), "El Mal Querer"),
    s("ROSALÍA ", "Con Altura", at(2026, 12, 2, 10), "El Mal Querer"),
    s("Rosalía", "Malamente", at(2026, 12, 2, 11), "El Mal Querer"),
    s("Rosalía", "Despechá", at(2026, 12, 3, 11)),
    s("Outro", "Con Altura", at(2026, 12, 3, 12)),
  ];

  it("soma plays, dias, primeira e última vez, músicas e álbuns", () => {
    const stats = itemStats(list, starts, matchArtist("rosalía"));
    expect(stats.plays).toBe(4);
    expect(stats.daysOn).toBe(3);
    expect(stats.perDay).toEqual([1, 2, 1]);
    expect(stats.first).toBe(at(2026, 12, 1, 10));
    expect(stats.last).toBe(at(2026, 12, 3, 11));
    expect(stats.tracks[0]).toEqual(["Con Altura", 2]);
    expect(stats.albums).toEqual([["El Mal Querer", 3]]);
  });

  it("filtra música e álbum pelo artista certo", () => {
    expect(itemStats(list, starts, matchTrack("Rosalía", "con altura")).plays).toBe(2);
    expect(itemStats(list, starts, matchAlbum("rosalía", "El Mal Querer")).plays).toBe(3);
    expect(itemStats(list, starts, matchAlbum("Rosalía", "")).plays).toBe(0);
  });

  it("separa os scrobbles de um dia em ordem", () => {
    const day = scrobblesOfDay(list, starts, 2);
    expect(day.map((x) => x.name)).toEqual(["Despechá", "Con Altura"]);
  });

  it("sem nada, devolve zeros", () => {
    const stats = itemStats([], starts, matchArtist("x"));
    expect(stats).toMatchObject({ plays: 0, daysOn: 0, first: null, last: null, tracks: [] });
  });
});

describe("repeat no mesmo dia", () => {
  const starts = dayStarts(at(2026, 12, 1), at(2026, 12, 2));
  it("acha a música mais repetida num dia (mínimo 3)", () => {
    const list = [
      ...Array.from({ length: 4 }, (_, i) => s("A", "x", at(2026, 12, 2, 8 + i))),
      ...Array.from({ length: 3 }, (_, i) => s("B", "y", at(2026, 12, 1, 8 + i))),
      s("A", "x", at(2026, 12, 1, 20)),
    ];
    expect(onRepeat(list, starts)).toEqual({ name: "x", artist: "A", count: 4, day: 1 });
  });

  it("menos de 3 no mesmo dia não conta", () => {
    expect(onRepeat([s("A", "x", at(2026, 12, 1, 8)), s("A", "x", at(2026, 12, 1, 9))], starts)).toBeNull();
  });
});

describe("destaques", () => {
  const artists = [
    { name: "Milo j", playcount: 300 },
    { name: "Rosalía", playcount: 100 },
  ];
  const tracks = [
    { name: "Bajo", artist: "Milo j", playcount: 30 },
    { name: "Gil", artist: "Milo j", playcount: 20 },
    { name: "CRANK", artist: "Slayyyter", playcount: 10 },
  ];

  it("monta só os cartões que têm dado, na ordem", () => {
    const list = buildHighlights({
      artists,
      tracks,
      artistChanges: [{ status: "same", prevRank: 1 }, { status: "new" }],
      trackChanges: [{ status: "new" }, { status: "up", delta: 2, prevRank: 4 }, { status: "up", delta: 5, prevRank: 8 }],
      total: 1000,
      daily: [3, 9, 1],
      repeat: { name: "x", artist: "A", count: 4, day: 1 },
    });
    expect(list.map((h) => h.kind)).toEqual(["share", "climb", "repeat", "bigDay", "debut", "newArtists"]);
    expect(list[0]).toEqual({ kind: "share", index: 0, pct: 30 });
    expect(list[1]).toEqual({ kind: "climb", index: 2, delta: 5 });
    expect(list[3]).toEqual({ kind: "bigDay", day: 1, count: 9 });
    expect(list[4]).toEqual({ kind: "debut", index: 0 });
    expect(list[5]).toEqual({ kind: "newArtists", indices: [1] });
  });

  it("sem comparação nem dia a dia, fica só o peso do nº 1", () => {
    const list = buildHighlights({ artists, tracks, artistChanges: null, trackChanges: null, total: 1000, daily: null, repeat: null });
    expect(list.map((h) => h.kind)).toEqual(["share"]);
  });
});
