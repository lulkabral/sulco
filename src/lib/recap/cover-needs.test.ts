import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coversNeeded } from "./cover-needs";
import { RECAP_LAYOUTS } from "./draw";

const FILES = { "toca-discos": "turntable", lineup: "lineup", classico: "classic", mosaico: "mosaic", prensagem: "press" } as const;

describe("coversNeeded", () => {
  it("pede só as capas que o formato usa", () => {
    expect(coversNeeded("toca-discos", 9)).toBe(3);
    expect(coversNeeded("lineup", 9)).toBe(3);
    expect(coversNeeded("classico", 9)).toBe(5);
  });

  it("o Mosaico mostra as 9 e a Prensagem tira as cores do vinil das 9", () => {
    expect(coversNeeded("mosaico", 9)).toBe(9);
    expect(coversNeeded("prensagem", 9)).toBe(9);
  });

  it("nunca pede mais do que os álbuns do período", () => {
    for (const l of RECAP_LAYOUTS) {
      expect(coversNeeded(l.id, 2)).toBe(2);
      expect(coversNeeded(l.id, 0)).toBe(0);
    }
  });

  it("nenhum layout usa uma capa fixa além das que são baixadas", () => {
    for (const l of RECAP_LAYOUTS) {
      const source = readFileSync(new URL(`./layouts/${FILES[l.id]}.ts`, import.meta.url), "utf8");
      const fixed = [...source.matchAll(/covers\[(\d+)\]/g)].map((m) => Number(m[1]));
      for (const i of fixed) expect(i).toBeLessThan(coversNeeded(l.id, 9));
    }
  });
});
