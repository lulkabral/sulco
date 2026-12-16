import { describe, expect, it } from "vitest";
import { albumHeading, dateText, pressWord, shortTag, titleShowsDates } from "./copy";

describe("albumHeading", () => {
  it("muda conforme o período", () => {
    expect(albumHeading("2026-10")).toBe("O álbum do mês");
    expect(albumHeading("overall")).toBe("O álbum da sua vida");
    expect(albumHeading("7day")).toBe("O álbum da semana");
    expect(albumHeading("12month")).toBe("O álbum do ano");
    expect(albumHeading("3month")).toBe("O álbum do período");
    expect(albumHeading("2025")).toBe("O álbum do ano");
  });
});

describe("shortTag", () => {
  it("mês vira 'OUT 26'; períodos têm rótulo próprio", () => {
    expect(shortTag("2026-10")).toBe("OUT 26");
    expect(shortTag("2019-03")).toBe("MAR 19");
    expect(shortTag("overall")).toBe("TUDO");
    expect(shortTag("7day")).toBe("7 DIAS");
    expect(shortTag("2025")).toBe("2025");
  });
});

describe("dateText", () => {
  const tz = "America/Sao_Paulo";
  it("Todo o tempo: desde o cadastro", () => {
    expect(dateText("overall", Date.UTC(2019, 2, 10, 15) / 1000, 1_794_600_000, tz)).toBe("desde março de 2019");
  });

  it("outros períodos: o intervalo", () => {
    const to = Date.UTC(2026, 10, 15, 15) / 1000;
    expect(dateText("7day", to - 7 * 86_400, to, tz)).toBe("8 – 15 nov 2026");
  });
});

describe("em outras línguas", () => {
  it("título do álbum e rótulo curto", () => {
    expect(albumHeading("overall", "en")).toBe("Album of your life");
    expect(albumHeading("2026-10", "es")).toBe("El álbum del mes");
    expect(shortTag("2026-10", "en")).toBe("OCT 26");
    expect(shortTag("7day", "es")).toBe("7 DÍAS");
  });
});

describe("titleShowsDates", () => {
  it("mês, ano e dias livres já dizem as datas no título", () => {
    expect(titleShowsDates("2026-09")).toBe(true);
    expect(titleShowsDates("2025")).toBe(true);
    expect(titleShowsDates("2026-10-10_2026-10-20")).toBe(true);
  });
  it("períodos que andam, não", () => {
    for (const p of ["7day", "1month", "3month", "12month", "overall"]) expect(titleShowsDates(p)).toBe(false);
  });
});

describe("pressWord", () => {
  it("mês pelo nome, ano, e o rótulo curtinho em minúsculas", () => {
    expect(pressWord("2026-09")).toBe("setembro");
    expect(pressWord("2026-09", "en")).toBe("september");
    expect(pressWord("2025")).toBe("2025");
    expect(pressWord("1month")).toBe("30 dias");
    expect(pressWord("1month", "es")).toBe(pressWord("1month", "es").toLowerCase());
  });
});
