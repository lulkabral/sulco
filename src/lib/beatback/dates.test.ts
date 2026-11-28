import { describe, expect, it } from "vitest";
import { BEATBACK_LAUNCH_MS, countdownParts, isBeatbackLive } from "./dates";

describe("beatback/dates", () => {
  it("estreia em 30/11/2026 às 09h de Brasília", () => {
    expect(new Date(BEATBACK_LAUNCH_MS).toISOString()).toBe("2026-11-30T12:00:00.000Z");
    expect(isBeatbackLive(BEATBACK_LAUNCH_MS - 1)).toBe(false);
    expect(isBeatbackLive(BEATBACK_LAUNCH_MS)).toBe(true);
  });

  it("calcula contagem regressiva até a estreia e marca done quando chega", () => {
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
