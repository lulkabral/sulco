import { describe, expect, it } from "vitest";
import { isNumbersMode, showsItemPlays, totalsText, wantsMinutes } from "./numbers";

const d = { total: 564, minutes: 1950 };

describe("totalsText", () => {
  it("mostra só o que foi escolhido", () => {
    expect(totalsText(d, "none", "pt")).toBeNull();
    expect(totalsText(d, "scrobbles", "pt")).toBe("564 scrobbles");
    expect(totalsText(d, "minutes", "pt")).toBe("1.950 minutos");
    expect(totalsText(d, "both", "pt")).toBe("564 scrobbles  ·  1.950 minutos");
  });

  it("minutos ainda não estimados: nada no modo minutos, só scrobbles no modo os dois", () => {
    const loading = { total: 564, minutes: null };
    expect(totalsText(loading, "minutes", "pt")).toBeNull();
    expect(totalsText(loading, "both", "pt")).toBe("564 scrobbles");
  });

  it("usa a língua da imagem", () => {
    expect(totalsText(d, "minutes", "en")).toBe("1,950 minutes");
  });
});

describe("modos", () => {
  it("reproduções de cada item só com scrobbles; minutos só quando pedidos", () => {
    expect(["none", "scrobbles", "minutes", "both"].map((m) => showsItemPlays(m as never))).toEqual([false, true, false, true]);
    expect(["none", "scrobbles", "minutes", "both"].map((m) => wantsMinutes(m as never))).toEqual([false, false, true, true]);
  });

  it("reconhece só os 4 modos", () => {
    expect(isNumbersMode("minutes")).toBe(true);
    expect(isNumbersMode("sim")).toBe(false);
    expect(isNumbersMode(true)).toBe(false);
  });
});
