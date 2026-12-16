import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs } from "./prefs";

describe("parsePrefs", () => {
  it("sem nada guardado: padrão (Toca-discos, Preto, sem números, vinil clássico)", () => {
    expect(parsePrefs(null)).toEqual({
      layout: "toca-discos",
      paletteId: "preto",
      pressPaletteId: "preto",
      pressStyle: "press",
      numbers: "none",
      vinylChoice: "classic",
      showUsername: true,
    });
  });

  it("lê escolhas válidas", () => {
    const raw = JSON.stringify({ layout: "lineup", paletteId: "capa", numbers: "minutes", coloredVinyl: true, showUsername: false });
    expect(parsePrefs(raw)).toEqual({ layout: "lineup", paletteId: "capa", pressPaletteId: "preto", pressStyle: "press", numbers: "minutes", vinylChoice: "auto", showUsername: false });
  });

  it("Prensagem: guarda a própria cor, aceita as do Beatback e recusa ids estranhos", () => {
    expect(parsePrefs(JSON.stringify({ layout: "prensagem", pressPaletteId: "bb-cobalto" }))).toMatchObject({ layout: "prensagem", pressPaletteId: "bb-cobalto", paletteId: "preto" });
    expect(parsePrefs(JSON.stringify({ pressPaletteId: "papel" })).pressPaletteId).toBe("papel");
    expect(parsePrefs(JSON.stringify({ pressPaletteId: "bb-xyz" })).pressPaletteId).toBe("preto");
    // Desde 16/12/2026, as cores do Beatback valem em todos os formatos.
    expect(parsePrefs(JSON.stringify({ paletteId: "bb-rosa" })).paletteId).toBe("bb-rosa");
    expect(parsePrefs(JSON.stringify({ pressStyle: "seal" })).pressStyle).toBe("seal");
    expect(parsePrefs(JSON.stringify({ pressStyle: "xyz" })).pressStyle).toBe("press");
  });

  it("guarda a cor personalizada e ignora cores inválidas", () => {
    expect(parsePrefs('{"vinylChoice":"#123abc"}').vinylChoice).toBe("#123abc");
    expect(parsePrefs('{"vinylChoice":"#xyzxyz"}').vinylChoice).toBe("classic");
  });

  it("campo inválido volta ao padrão só naquele campo", () => {
    const raw = JSON.stringify({ layout: "xyz", paletteId: "vinho", numbers: "sim", coloredVinyl: 1 });
    expect(parsePrefs(raw)).toEqual({ ...DEFAULT_PREFS, paletteId: "vinho" });
  });

  it("texto quebrado volta ao padrão", () => {
    expect(parsePrefs("{nao é json")).toEqual(DEFAULT_PREFS);
  });
});

describe("showUsername", () => {
  it("vem ligado por padrão e respeita o que foi guardado", () => {
    expect(parsePrefs(null).showUsername).toBe(true);
    expect(parsePrefs(JSON.stringify({ showUsername: false })).showUsername).toBe(false);
    expect(parsePrefs(JSON.stringify({ showUsername: "não" })).showUsername).toBe(true);
  });
});

describe("numbers", () => {
  it("a chave antiga continua valendo: ligada vira os dois, desligada vira nenhum", () => {
    expect(parsePrefs(JSON.stringify({ showNumbers: true })).numbers).toBe("both");
    expect(parsePrefs(JSON.stringify({ showNumbers: false })).numbers).toBe("none");
  });

  it("o modo novo vale mais que a chave antiga", () => {
    expect(parsePrefs(JSON.stringify({ numbers: "scrobbles", showNumbers: true })).numbers).toBe("scrobbles");
  });
});
