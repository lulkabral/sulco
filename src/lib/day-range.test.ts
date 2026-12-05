import { describe, expect, it } from "vitest";
import {
  checkDayRange,
  dayRangeId,
  dayRangeLabel,
  dayRangeShortLabel,
  dayRangeTag,
  dayRangeTimestamps,
  isDayRangeAllowed,
  MAX_RANGE_DAYS,
  parseDayId,
  parseDayRangeId,
  rangeDays,
  usesScrobbles,
} from "./day-range";

describe("parseDayId", () => {
  it("aceita datas que existem", () => {
    expect(parseDayId("2026-10-20")).toEqual({ year: 2026, month: 10, day: 20 });
    expect(parseDayId("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
  });
  it("recusa datas que não existem e formatos errados", () => {
    expect(parseDayId("2026-02-29")).toBeNull();
    expect(parseDayId("2026-04-31")).toBeNull();
    expect(parseDayId("2026-13-01")).toBeNull();
    expect(parseDayId("2026-10-00")).toBeNull();
    expect(parseDayId("2001-12-31")).toBeNull();
    expect(parseDayId("2026-10-2")).toBeNull();
    expect(parseDayId(null)).toBeNull();
  });
});

describe("parseDayRangeId", () => {
  it("lê começo e fim", () => {
    expect(parseDayRangeId("2026-10-10_2026-10-20")).toEqual({
      start: { year: 2026, month: 10, day: 10 },
      end: { year: 2026, month: 10, day: 20 },
    });
  });
  it("aceita um dia só", () => {
    const r = parseDayRangeId("2026-10-10_2026-10-10");
    expect(r && rangeDays(r)).toBe(1);
  });
  it("recusa fim antes do começo, mais de 1 ano e lixo", () => {
    expect(parseDayRangeId("2026-10-20_2026-10-10")).toBeNull();
    expect(parseDayRangeId("2025-01-01_2026-01-02")).toBeNull();
    expect(parseDayRangeId("2026-10")).toBeNull();
    expect(parseDayRangeId("2026-10-10~2026-10-20")).toBeNull();
    expect(parseDayRangeId("2026-10-10_2026-10-20x")).toBeNull();
  });
  it("conta os dias com o primeiro e o último", () => {
    expect(rangeDays(parseDayRangeId("2026-10-10_2026-10-20")!)).toBe(11);
    expect(rangeDays(parseDayRangeId("2025-12-28_2026-01-03")!)).toBe(7);
    expect(rangeDays(parseDayRangeId("2025-01-01_2025-12-31")!)).toBe(365);
    expect(rangeDays(parseDayRangeId("2024-01-01_2024-12-31")!)).toBe(MAX_RANGE_DAYS);
  });
  it("dayRangeId monta o valor do endereço", () => {
    expect(dayRangeId({ year: 2026, month: 9, day: 5 }, { year: 2026, month: 10, day: 1 })).toBe(
      "2026-09-05_2026-10-01",
    );
  });
});

describe("isDayRangeAllowed", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  const registeredAt = Date.UTC(2020, 5, 15, 10) / 1000; // 15/06/2020
  it("aceita do cadastro até hoje, com 1 dia de folga para o fuso", () => {
    expect(isDayRangeAllowed("2026-10-10_2026-10-20", registeredAt, now)).toBe(true);
    expect(isDayRangeAllowed("2026-12-01_2026-12-06", registeredAt, now)).toBe(true);
    expect(isDayRangeAllowed("2020-06-14_2020-06-20", registeredAt, now)).toBe(true);
  });
  it("recusa futuro e antes do cadastro", () => {
    expect(isDayRangeAllowed("2026-12-01_2026-12-07", registeredAt, now)).toBe(false);
    expect(isDayRangeAllowed("2020-06-13_2020-06-20", registeredAt, now)).toBe(false);
    expect(isDayRangeAllowed("lixo", registeredAt, now)).toBe(false);
  });
  it("cadastro desconhecido não limita o começo", () => {
    expect(isDayRangeAllowed("2005-01-01_2005-01-31", 0, now)).toBe(true);
  });
});

describe("dayRangeTimestamps", () => {
  it("vai da meia-noite do 1º dia ao último segundo do último dia (fuso do aparelho)", () => {
    const now = new Date(2026, 11, 5).getTime() / 1000;
    const r = dayRangeTimestamps("2026-10-10_2026-10-20", now)!;
    expect(r.from).toBe(new Date(2026, 9, 10).getTime() / 1000);
    expect(r.to).toBe(new Date(2026, 9, 21).getTime() / 1000 - 1);
    expect(r.ongoing).toBe(false);
  });
  it("período que termina hoje vai até agora, arredondado em 10 min", () => {
    const now = new Date(2026, 11, 5, 15, 7).getTime() / 1000;
    const r = dayRangeTimestamps("2026-12-01_2026-12-05", now)!;
    expect(r.to).toBe(new Date(2026, 11, 5, 15, 0).getTime() / 1000);
    expect(r.ongoing).toBe(true);
  });
  it("período que ainda não começou -> null", () => {
    const now = new Date(2026, 11, 5).getTime() / 1000;
    expect(dayRangeTimestamps("2026-12-06_2026-12-06", now)).toBeNull();
  });
});

describe("usesScrobbles", () => {
  it("até 31 dias soma os scrobbles; mais que isso usa os gráficos", () => {
    expect(usesScrobbles("2026-10-01_2026-10-31")).toBe(true);
    expect(usesScrobbles("2026-10-01_2026-11-01")).toBe(false);
    expect(usesScrobbles("lixo")).toBe(false);
  });
});

describe("rótulos", () => {
  it("dayRangeLabel segue a linha de datas do recap", () => {
    expect(dayRangeLabel("2026-10-10_2026-10-20")).toBe("10 – 20 out 2026");
    expect(dayRangeLabel("2026-09-28_2026-10-05")).toBe("28 set – 5 out 2026");
    expect(dayRangeLabel("2025-12-28_2026-01-03")).toBe("28 dez 2025 – 3 jan 2026");
    expect(dayRangeLabel("2026-10-10_2026-10-10")).toBe("10 out 2026");
    expect(dayRangeLabel("2026-10-10_2026-10-20", "en")).toBe("10 – 20 Oct 2026");
    expect(dayRangeLabel("lixo")).toBe("");
  });
  it("dayRangeShortLabel só mostra o ano fora do ano corrente", () => {
    expect(dayRangeShortLabel("2026-10-10_2026-10-20", 2026)).toBe("10–20 out");
    expect(dayRangeShortLabel("2026-09-28_2026-10-05", 2026)).toBe("28 set–5 out");
    expect(dayRangeShortLabel("2026-10-10_2026-10-10", 2026)).toBe("10 out");
    expect(dayRangeShortLabel("2025-10-10_2025-10-20", 2026)).toBe("10–20 out 2025");
    expect(dayRangeShortLabel("2025-12-28_2026-01-03", 2026)).toBe("28 dez–3 jan");
    expect(dayRangeShortLabel("2026-10-10_2026-10-20", 2026, "es")).toBe("10–20 oct");
  });
  it("dayRangeTag conta os dias", () => {
    expect(dayRangeTag("2026-10-10_2026-10-20")).toBe("11 DIAS");
    expect(dayRangeTag("2026-10-10_2026-10-10")).toBe("1 DIA");
    expect(dayRangeTag("2026-10-10_2026-10-20", "en")).toBe("11 DAYS");
  });
});

describe("checkDayRange", () => {
  const min = "2020-06-15";
  const max = "2026-12-05";
  it("aceita um período válido, inclusive um dia só", () => {
    expect(checkDayRange("2026-10-10", "2026-10-20", min, max)).toBeNull();
    expect(checkDayRange("2026-12-05", "2026-12-05", min, max)).toBeNull();
    expect(checkDayRange("2025-01-01", "2025-12-31", min, max)).toBeNull();
  });
  it("aponta campo vazio, ordem trocada, mais de 1 ano e fora do permitido", () => {
    expect(checkDayRange("", "2026-10-20", min, max)).toBe("incomplete");
    expect(checkDayRange("2026-10-20", "2026-10-10", min, max)).toBe("order");
    expect(checkDayRange("2025-01-01", "2026-01-02", min, max)).toBe("tooLong");
    expect(checkDayRange("2020-06-14", "2020-06-20", min, max)).toBe("outside");
    expect(checkDayRange("2026-12-01", "2026-12-06", min, max)).toBe("outside");
  });
});
