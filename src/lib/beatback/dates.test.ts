import { describe, expect, it } from "vitest";
import { BEATBACK_LAUNCH_MS, BEATBACK_YEAR, countdownParts, quarterRanges } from "./dates";

describe("beatback/dates", () => {
  it("gera os 4 trimestres de 2026 em dezembro com Q1-Q3 fechados e Q4 em andamento", () => {
    const dec1 = Math.floor(new Date(2026, 11, 1, 12, 0, 0).getTime() / 1000);
    const qs = quarterRanges(BEATBACK_YEAR, dec1);
    expect(qs.map((q) => q.id)).toEqual(["q1", "q2", "q3", "q4"]);
    expect(qs[0].ongoing).toBe(false);
    expect(qs[1].ongoing).toBe(false);
    expect(qs[2].ongoing).toBe(false);
    expect(qs[3].ongoing).toBe(true);
    // Cada trimestre começa 1 segundo após o fim do anterior.
    expect(qs[1].from).toBe(qs[0].to + 1);
    expect(qs[2].from).toBe(qs[1].to + 1);
    expect(qs[3].from).toBe(qs[2].to + 1);
  });

  it("não inclui trimestres futuros quando ainda estamos no meio do ano", () => {
    const may15 = Math.floor(new Date(2026, 4, 15, 10, 0, 0).getTime() / 1000);
    const qs = quarterRanges(BEATBACK_YEAR, may15);
    expect(qs.map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(qs[0].ongoing).toBe(false);
    expect(qs[1].ongoing).toBe(true);
  });

  it("calcula contagem regressiva até 01/12/2026 e marca done quando chega", () => {
    const twoDaysBefore = BEATBACK_LAUNCH_MS - (2 * 86_400 + 3 * 3600 + 15 * 60 + 42) * 1000;
    expect(countdownParts(twoDaysBefore)).toEqual({
      done: false,
      days: 2,
      hours: 3,
      minutes: 15,
      seconds: 42,
    });
    expect(countdownParts(BEATBACK_LAUNCH_MS)).toEqual({
      done: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
    expect(countdownParts(BEATBACK_LAUNCH_MS + 5000).done).toBe(true);
  });
});
