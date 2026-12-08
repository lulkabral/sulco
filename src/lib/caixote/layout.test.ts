import { describe, expect, it } from "vitest";
import {
  ARRANGEMENT_IDS,
  ARRANGEMENTS,
  FORMAT_IDS,
  GAPS,
  MAX_DISCS,
  belowColumns,
  caixoteLayout,
  usedRows,
  capacity,
  effectiveLegend,
  fitGridWidth,
  gridHeight,
  type CaixoteLayoutOptions,
  type GapId,
  type LegendMode,
} from "./layout";

const base: CaixoteLayoutOptions = { arrangement: "d25", format: "fit", legend: "side", gap: "thin", hasTitle: true };
const LEGENDS: LegendMode[] = ["side", "below", "none"];
const GAP_IDS = Object.keys(GAPS) as GapId[];

/** Todas as combinações de arranjo, formato, lista, espaço e título. */
const all: CaixoteLayoutOptions[] = ARRANGEMENT_IDS.flatMap((arrangement) =>
  FORMAT_IDS.flatMap((format) =>
    LEGENDS.flatMap((legend) =>
      GAP_IDS.flatMap((gap) => [true, false].map((hasTitle) => ({ arrangement, format, legend, gap, hasTitle }))),
    ),
  ),
);

describe("capacity", () => {
  it("soma as fileiras", () => {
    expect(capacity("g3")).toBe(9);
    expect(capacity("g10")).toBe(MAX_DISCS);
    expect(capacity("d25")).toBe(25);
    expect(capacity("d40")).toBe(40);
  });
});

describe("fitGridWidth e gridHeight", () => {
  it("usa a largura toda quando a altura sobra", () => {
    expect(fitGridWidth([3, 3, 3], 0, 600, 2000)).toBe(600);
  });
  it("encolhe para caber na altura, com espaço entre as capas", () => {
    const w = fitGridWidth([3, 4, 5], 8, 1000, 500);
    expect(gridHeight([3, 4, 5], 8, w)).toBeCloseTo(500, 6);
  });
});

describe("effectiveLegend e belowColumns", () => {
  it("lista ao lado vai para baixo com mais de 25 discos", () => {
    expect(effectiveLegend("side", "d25")).toBe("side");
    expect(effectiveLegend("side", "d40")).toBe("below");
    expect(effectiveLegend("none", "g10")).toBe("none");
  });
  it("mais discos, mais colunas", () => {
    expect([9, 16, 25, 40, 49, 100].map(belowColumns)).toEqual([1, 2, 2, 3, 3, 4]);
  });
});

describe("caixoteLayout", () => {
  it.each(all.map((o) => [`${o.arrangement} ${o.format} ${o.legend} ${o.gap} título:${o.hasTitle}`, o] as const))(
    "%s: capas dentro do espaço, sem se encostar no título, na lista nem na margem de baixo",
    (_, o) => {
      const l = caixoteLayout(o);
      expect(l.cells).toHaveLength(capacity(o.arrangement));
      const footerTop = l.contentBottom;
      const contentTop = l.title ? l.title.baseline : l.margin;
      for (const c of l.cells) {
        expect(c.size).toBeGreaterThan(20);
        expect(c.x).toBeGreaterThanOrEqual(l.margin - 1e-6);
        expect(c.x + c.size).toBeLessThanOrEqual(l.width - l.margin + 1e-6);
        expect(c.y).toBeGreaterThanOrEqual(contentTop - 1e-6);
        expect(c.y + c.size).toBeLessThanOrEqual(footerTop + 1e-6);
      }
      if (l.legend) {
        expect(l.legend.lines).toHaveLength(capacity(o.arrangement));
        const right = Math.max(...l.cells.map((c) => c.x + c.size));
        const bottom = Math.max(...l.cells.map((c) => c.y + c.size));
        for (const line of l.legend.lines) {
          expect(line.y).toBeLessThanOrEqual(footerTop + 1e-6);
          expect(line.maxWidth).toBeGreaterThan(40);
          expect(line.textX + line.maxWidth).toBeLessThanOrEqual(l.width - l.margin + 1e-6);
          if (l.legendMode === "side") expect(line.x).toBeGreaterThan(right);
          else expect(line.y - l.legend.fontSize).toBeGreaterThan(bottom);
        }
      }
    },
  );

  it("todas as fileiras têm a mesma largura e as capas não se sobrepõem", () => {
    const l = caixoteLayout({ ...base, gap: "wide" });
    let start = 0;
    const widths = ARRANGEMENTS.d25.map((n) => {
      const row = l.cells.slice(start, start + n);
      start += n;
      for (let i = 1; i < row.length; i++) {
        expect(row[i].x - (row[i - 1].x + row[i - 1].size)).toBeCloseTo(GAPS.wide, 6);
      }
      return row.at(-1)!.x + row.at(-1)!.size - row[0].x;
    });
    for (const w of widths) expect(w).toBeCloseTo(widths[0], 6);
  });

  it("degraus: as primeiras capas são as maiores", () => {
    const l = caixoteLayout(base);
    expect(l.cells[0].size).toBeGreaterThan(l.cells[24].size);
  });

  it("sem título, as capas sobem; sem lista, ficam centralizadas e maiores", () => {
    const withTitle = caixoteLayout({ ...base, legend: "none" });
    const noTitle = caixoteLayout({ ...base, legend: "none", hasTitle: false });
    expect(noTitle.title).toBeNull();
    expect(noTitle.cells[0].size).toBeGreaterThanOrEqual(withTitle.cells[0].size);
    const side = caixoteLayout(base);
    expect(withTitle.cells[0].size).toBeGreaterThan(side.cells[0].size);
    const left = withTitle.cells[0].x;
    const right = withTitle.width - Math.max(...withTitle.cells.map((c) => c.x + c.size));
    expect(left).toBeCloseTo(right, 6);
  });

  it.each(all.filter((o) => o.format === "fit").map((o) => [`${o.arrangement} ${o.legend} ${o.gap} título:${o.hasTitle}`, o] as const))(
    "Ajustado %s: a imagem acaba no conteúdo, sem faixa vazia em cima nem embaixo",
    (_, o) => {
      const l = caixoteLayout(o);
      const contentTop = l.title ? l.margin + 78 : l.margin;
      expect(l.cells[0].y).toBeCloseTo(contentTop, 0);
      const bottom = Math.max(
        ...l.cells.map((c) => c.y + c.size),
        ...(l.legend?.lines.map((line) => line.y) ?? []),
      );
      // Do fim do conteúdo até a borda: só a margem, nada além (sem rodapé).
      // (a última linha da lista é medida pela base das letras, uns px acima do fim do bloco)
      expect(l.height - bottom).toBeLessThanOrEqual(l.margin + 12);
      // As capas ficam do tamanho que teriam sem limite de altura.
      const free = caixoteLayout({ ...o, format: "portrait" });
      expect(l.cells[0].size).toBeGreaterThanOrEqual(free.cells[0].size - 1e-6);
    },
  );

  it("Ajustado: 5×5 com nomes ao lado fica bem mais baixo que o Retrato (sem a sobra)", () => {
    const fit = caixoteLayout({ ...base, arrangement: "g5" });
    const pt = caixoteLayout({ ...base, arrangement: "g5", format: "portrait" });
    expect(fit.height).toBeLessThan(900);
    expect(fit.height).toBeLessThan(pt.height);
    expect(fit.cells[0].size).toBeCloseTo(pt.cells[0].size, 6);
  });

  it("só dois formatos: o Ajustado (\"Quadrado\" na tela) e o Retrato 4:5", () => {
    expect(FORMAT_IDS).toEqual(["fit", "portrait"]);
    expect(caixoteLayout({ ...base, format: "portrait" }).height).toBe(1350);
  });
});

describe("usedRows e fileiras cortadas no arquivo", () => {
  const discs = (n: number, total = 25) => Array.from({ length: total }, (_, i) => (i < n ? { album: "x" } : null));

  it("conta até a última fileira com disco", () => {
    expect(usedRows("g5", discs(15))).toBe(3);
    expect(usedRows("g5", discs(16))).toBe(4);
    expect(usedRows("g5", discs(25))).toBe(5);
    expect(usedRows("g3", discs(1, 9))).toBe(1);
    // Degraus 25: 3 + 4 + 5 = 12, o 13º já está na 4ª fileira.
    expect(usedRows("d25", discs(13))).toBe(4);
  });

  it("buraco no meio não corta; caixote vazio fica inteiro", () => {
    const d = discs(0);
    d[22] = { album: "x" };
    expect(usedRows("g5", d)).toBe(5);
    expect(usedRows("g5", discs(0))).toBe(5);
  });

  it("um top 15 num 5×5 sai com 15 capas, 15 linhas e mais baixo", () => {
    const o = { arrangement: "g5", format: "fit", legend: "side", gap: "thin", hasTitle: false } as const;
    const full = caixoteLayout(o);
    const cut = caixoteLayout({ ...o, rows: 3 });
    expect(cut.cells).toHaveLength(15);
    expect(cut.legend?.lines).toHaveLength(15);
    expect(cut.height).toBeLessThan(full.height);
    for (const c of cut.cells) expect(c.y + c.size).toBeLessThanOrEqual(cut.contentBottom);
  });
});
