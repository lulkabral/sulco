import { describe, expect, it } from "vitest";
import { formatHeight, pilhaData, pilhaScale } from "./pilha";

describe("pilhaData", () => {
  it("bate com o exemplo do protótipo (8.929 minutos)", () => {
    const p = pilhaData(8929);
    expect(p.lps).toBe(203);
    expect(p.cm).toBe(81);
    expect(p.obj.id).toBe("guitar");
    expect(p.kind).toBe("near");
  });
  it("do tamanho e mais alto", () => {
    expect(pilhaData(11000).kind).toBe("same"); // 250 LPs, 100 cm
    expect(pilhaData(11000).obj.id).toBe("guitar");
    const big = pilhaData(60000); // 1364 LPs, 546 cm
    expect(big.obj.id).toBe("giraffe");
    expect(big.kind).toBe("same");
    expect(pilhaData(20000).kind).toBe("taller"); // 455 LPs, 182 cm, pessoa
  });
  it("aguenta zero minutos", () => {
    const p = pilhaData(0);
    expect(p.lps).toBe(0);
    expect(p.obj.id).toBe("speaker");
  });
});

describe("formatHeight e escala", () => {
  it("cm até 99 e metros a partir de 100", () => {
    expect(formatHeight(81, "pt-BR")).toBe("81 cm");
    expect(formatHeight(182, "pt-BR")).toBe("1,82 m");
  });
  it("frase longa encolhe a área da pilha", () => {
    const p = pilhaData(8929);
    expect(pilhaScale(p, "Quase um violão em pé.").area).toBe(35);
    expect(pilhaScale(p, "Mais alto que um prédio de 3 andares.").area).toBe(30);
    expect(pilhaScale(p, "x").slices).toBeGreaterThanOrEqual(10);
  });
});
