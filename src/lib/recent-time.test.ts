import { describe, expect, it } from "vitest";
import { formatPlayedAt } from "./recent-time";

describe("formatPlayedAt", () => {
  const now = Date.UTC(2026, 11, 5, 15, 0) / 1000;
  it("menos de 1 minuto: agora há pouco", () => {
    expect(formatPlayedAt(now - 20, now)).toBe("agora há pouco");
    expect(formatPlayedAt(now + 30, now)).toBe("agora há pouco");
    expect(formatPlayedAt(now - 20, now, "en")).toBe("just now");
  });
  it("minutos e horas, em texto relativo", () => {
    expect(formatPlayedAt(now - 5 * 60, now)).toMatch(/5 min/);
    expect(formatPlayedAt(now - 3 * 3600 - 100, now)).toMatch(/3 h/);
    expect(formatPlayedAt(now - 5 * 60, now, "en")).toMatch(/5 min.*ago/);
  });
  it("mais de 1 dia: dia, mês e hora no fuso dado", () => {
    const text = formatPlayedAt(Date.UTC(2026, 11, 3, 1, 14) / 1000, now, "pt", "America/Sao_Paulo");
    expect(text).toBe("02/12, 22:14");
  });
});
