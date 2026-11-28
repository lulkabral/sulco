import { describe, expect, it } from "vitest";
import { chooseSeal, type SealInput } from "./seal-rules";
import {
  bestIndexFor,
  daysElapsed,
  firstOfArtist,
  hiddenTrack,
  localDay,
  loopCandidate,
  maxRepeat,
  monthRanges,
  nightShare,
  oldest,
  peakDay,
  weekRanges,
  type Play,
} from "./year-moments";

const at = (y: number, m: number, d: number, h = 12, min = 0) => Math.floor(new Date(y, m - 1, d, h, min).getTime() / 1000);
const play = (name: string, artist: string, t: number): Play => ({ name, artist, playedAt: t });

describe("intervalos", () => {
  it("meses até agora e semanas de 7 dias", () => {
    const months = monthRanges(2026, at(2026, 3, 15));
    expect(months).toHaveLength(3);
    expect(months[2].to).toBe(at(2026, 3, 15));
    const weeks = weekRanges(months[0]);
    expect(weeks).toHaveLength(5);
    expect(weeks[0].to - weeks[0].from).toBe(7 * 86_400 - 1);
  });
  it("dias passados do ano", () => {
    expect(daysElapsed(2026, at(2026, 1, 10, 0))).toBe(9);
  });
});

describe("momentos", () => {
  const plays = [
    play("Basket Case", "Green Day", at(2026, 3, 3, 10)),
    play("Basket Case", "Green Day", at(2026, 3, 3, 11)),
    play("basket case", "Green Day", at(2026, 3, 3, 23)),
    play("Kryptonite", "3 Doors Down", at(2026, 3, 4, 1)),
    play("Kryptonite", "3 Doors Down", at(2026, 3, 4, 2)),
    play("Basket Case", "Green Day", at(2026, 3, 5, 9)),
  ];
  it("loop: a música que mais repetiu num dia, no fuso local", () => {
    const m = maxRepeat(plays)!;
    expect(m.title).toBe("Basket Case");
    expect(m.times).toBe(3);
    expect(m.day).toBe(localDay(at(2026, 3, 3)).noon);
  });
  it("auge de uma música, primeira vez com um artista e o mais antigo", () => {
    expect(peakDay(plays, "Kryptonite", "3 Doors Down")).toEqual({ day: localDay(at(2026, 3, 4)).noon, plays: 2 });
    expect(firstOfArtist(plays, "green day")).toBe(at(2026, 3, 3, 10));
    expect(oldest(plays)?.name).toBe("Basket Case");
    expect(peakDay(plays, "Outra", "X")).toBeNull();
  });
  it("madrugada: 0h às 5h", () => {
    expect(nightShare(plays)).toEqual({ pct: 33, sample: 6 });
    expect(nightShare([])).toEqual({ pct: 0, sample: 0 });
  });
  it("gráficos: o mês de pico de uma música e a candidata ao loop", () => {
    const charts = [
      { items: [{ name: "A", artist: "x", playcount: 9 }], totalItems: 1 },
      { items: [{ name: "Basket Case", artist: "Green Day", playcount: 40 }, { name: "A", artist: "x", playcount: 12 }], totalItems: 2 },
    ];
    expect(bestIndexFor(charts, "A", "x")).toBe(1);
    expect(bestIndexFor(charts, "Z", "z")).toBe(-1);
    expect(loopCandidate(charts)).toEqual({ index: 1, title: "Basket Case", artist: "Green Day", plays: 40 });
  });
});

describe("hiddenTrack", () => {
  const prev = { items: [{ name: "Feel Good Inc.", artist: "Gorillaz", playcount: 80 }, { name: "B", artist: "y", playcount: 50 }], totalItems: 2 };
  it("só afirma 'nenhuma vez' com a lista de 2026 completa", () => {
    const yearDone = { items: [{ name: "B", artist: "y", playcount: 3 }], totalItems: 1 };
    expect(hiddenTrack(prev, yearDone, [])?.name).toBe("Feel Good Inc.");
    const yearCut = { items: [{ name: "B", artist: "y", playcount: 3 }], totalItems: 900 };
    expect(hiddenTrack(prev, yearCut, [])).toBeNull();
    const monthsDone = [{ items: [{ name: "Feel Good Inc.", artist: "Gorillaz", playcount: 1 }], totalItems: 1 }];
    expect(hiddenTrack(prev, yearCut, monthsDone)?.name).toBe("B");
  });
});

describe("chooseSeal", () => {
  const base: SealInput = {
    totalPlays: 1000,
    artists: [
      { name: "A", plays: 150, rank: 1, listeners: 2_000_000 },
      { name: "B", plays: 100, rank: 2, listeners: 900_000 },
      { name: "C", plays: 80, rank: 3, listeners: 500_000 },
    ],
    countries: [
      { code: "US", weight: 500 },
      { code: "BR", weight: 300 },
    ],
    totalCountries: 4,
    genres: [
      { name: "rock", weight: 50 },
      { name: "pop", weight: 50 },
    ],
    loopTimes: 6,
    night: { pct: 10, sample: 1200 },
    nightMinSample: 600,
    perDay: 20,
    year: 2026,
  };
  it("segue a ordem da lista", () => {
    expect(chooseSeal({ ...base, artists: [...base.artists, { name: "Raro", plays: 20, rank: 4, listeners: 4312 }] })).toEqual({ id: "cult", args: ["4312"] });
    expect(chooseSeal({ ...base, countries: [{ code: "BR", weight: 700 }, { code: "US", weight: 300 }] }).id).toBe("ufanista");
    expect(chooseSeal({ ...base, countries: [{ code: "US", weight: 950 }, { code: "BR", weight: 50 }], totalCountries: 12 })).toEqual({ id: "gringo", args: ["12"] });
    expect(chooseSeal({ ...base, genres: [{ name: "Reggaeton", weight: 40 }, { name: "pop", weight: 60 }] }).id).toBe("hispanico");
    expect(chooseSeal({ ...base, genres: [{ name: "house", weight: 40 }, { name: "pop", weight: 60 }] }).id).toBe("clubber");
    expect(chooseSeal({ ...base, artists: [{ ...base.artists[0], plays: 300 }] })).toEqual({ id: "monogamico", args: ["30", "A"] });
  });
  it("os últimos da lista e o onívoro de reserva", () => {
    const flat = { ...base, genres: Array.from({ length: 6 }, (_, i) => ({ name: `g${i}`, weight: 10 })) };
    expect(chooseSeal(flat)).toEqual({ id: "onivoro", args: ["6"] });
    expect(chooseSeal({ ...base, loopTimes: 23 })).toEqual({ id: "riscado", args: ["23"] });
    expect(chooseSeal({ ...base, night: { pct: 44, sample: 1200 } }).id).toBe("corujao");
    expect(chooseSeal({ ...base, night: { pct: 44, sample: 100 } }).id).not.toBe("corujao");
    expect(chooseSeal({ ...base, perDay: 112 })).toEqual({ id: "maratonista", args: ["112"] });
    expect(chooseSeal(base)).toEqual({ id: "onivoro", args: ["2"] });
  });
  it("underground: mais da metade dos plays em artistas pequenos", () => {
    const small = base.artists.map((a) => ({ ...a, listeners: 50_000 }));
    expect(chooseSeal({ ...base, artists: small }).id).toBe("underground");
  });
});
