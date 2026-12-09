// Onde fica cada coisa na imagem do Caixote: capas, título, lista de nomes e rodapé.
// Funções puras (sem canvas), com teste em layout.test.ts. O desenho fica em draw.ts.

/** Arranjos: cada número é uma fileira de capas, de cima para baixo. */
export const ARRANGEMENTS = {
  g3: [3, 3, 3],
  g4: [4, 4, 4, 4],
  g5: [5, 5, 5, 5, 5],
  g7: [7, 7, 7, 7, 7, 7, 7],
  g10: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10],
  /** Degraus: fileiras que vão ficando menores, com as primeiras capas maiores. */
  d25: [3, 4, 5, 6, 7],
  d40: [4, 5, 5, 6, 6, 7, 7],
} as const satisfies Record<string, readonly number[]>;
export type ArrangementId = keyof typeof ARRANGEMENTS;
export const ARRANGEMENT_IDS = Object.keys(ARRANGEMENTS) as ArrangementId[];

/** Maior número de capas de um arranjo (10×10). */
export const MAX_DISCS = 100;

/**
 * Formatos da imagem, em pixels do desenho. O arquivo sai em `EXPORT_SCALE` vezes isso.
 * "Quadrado" na tela (`fit`, como o Topster) não tem altura fixa: a imagem termina onde terminam as
 * capas e a lista, sem faixas vazias em cima e embaixo.
 */
export const FORMATS: Record<"fit" | "portrait", { width: number; height: number | null }> = {
  fit: { width: 1080, height: null },
  portrait: { width: 1080, height: 1350 },
};
export type CaixoteFormat = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as CaixoteFormat[];
export const EXPORT_SCALE = 2;

/** Espaço entre as capas, em pixels do desenho. */
export const GAPS = { none: 0, thin: 8, wide: 20 } as const;
export type GapId = keyof typeof GAPS;

/** Lista de nomes: ao lado das capas, embaixo ou sem lista. */
export type LegendMode = "side" | "below" | "none";

/** Acima disso a lista ao lado fica apertada demais e vai para baixo. */
export const SIDE_LEGEND_MAX = 25;

export type CaixoteLayoutOptions = {
  arrangement: ArrangementId;
  format: CaixoteFormat;
  legend: LegendMode;
  gap: GapId;
  hasTitle: boolean;
  /**
   * Quantas fileiras do arranjo entram (as primeiras). O arquivo baixado usa só até a última
   * fileira com disco (`usedRows`), para um top 15 num 5×5 sair com 3 fileiras. Sem isso, todas.
   */
  rows?: number;
};

export type CaixoteCell = { index: number; x: number; y: number; size: number };

/** Uma linha da lista: posição do número (x) e do texto (textX), linha de base (y). */
export type LegendLine = { index: number; x: number; textX: number; y: number; maxWidth: number };

export type CaixoteLayout = {
  width: number;
  height: number;
  margin: number;
  title: { x: number; baseline: number; size: number; maxWidth: number } | null;
  cells: CaixoteCell[];
  /** A lista que vale de fato ("side" pode virar "below"). */
  legendMode: LegendMode;
  legend: { fontSize: number; lines: LegendLine[] } | null;
  /** Onde o conteúdo pode ir até (a margem de baixo). Sem rodapé: a imagem é só da pessoa. */
  contentBottom: number;
};

export function capacity(arrangement: ArrangementId): number {
  return ARRANGEMENTS[arrangement].reduce((sum, n) => sum + n, 0);
}

/**
 * Fileiras até a última com algum disco (pelo menos 1). Caixote vazio usa todas, para a imagem
 * não encolher a nada.
 */
export function usedRows(arrangement: ArrangementId, discs: readonly unknown[]): number {
  const rows = ARRANGEMENTS[arrangement];
  let last = -1;
  let start = 0;
  rows.forEach((c, r) => {
    for (let k = start; k < start + c; k++) if (discs[k]) last = r;
    start += c;
  });
  return last < 0 ? rows.length : last + 1;
}

/** Lista ao lado só cabe com até 25 discos; com mais, vai para baixo. */
export function effectiveLegend(mode: LegendMode, arrangement: ArrangementId): LegendMode {
  if (mode === "side" && capacity(arrangement) > SIDE_LEGEND_MAX) return "below";
  return mode;
}

/** Colunas da lista embaixo: mais discos, mais colunas. */
export function belowColumns(count: number): number {
  if (count <= 9) return 1;
  if (count <= 30) return 2;
  if (count <= 49) return 3;
  return 4;
}

/**
 * Maior largura das capas que cabe em `maxWidth` x `maxHeight`. Todas as fileiras têm a mesma
 * largura; a altura de uma fileira de `c` capas é (largura - gap·(c-1)) / c.
 */
export function fitGridWidth(rows: readonly number[], gap: number, maxWidth: number, maxHeight: number): number {
  const inverse = rows.reduce((sum, c) => sum + 1 / c, 0);
  const fixed = rows.reduce((sum, c) => sum + (gap * (c - 1)) / c, 0);
  const byHeight = (maxHeight - gap * (rows.length - 1) + fixed) / inverse;
  return Math.max(0, Math.min(maxWidth, byHeight));
}

/** Altura total das capas para a largura dada. */
export function gridHeight(rows: readonly number[], gap: number, width: number): number {
  return rows.reduce((sum, c) => sum + (width - gap * (c - 1)) / c, 0) + gap * (rows.length - 1);
}

// Medidas do desenho (pixels de 1080 de largura).
const MARGIN = 56;
const TITLE_SIZE = 46;
const TITLE_BLOCK = 78;
const SIDE_GUTTER = 36;
const BELOW_GUTTER = 28;
/** Espaço a mais entre grupos (uma fileira de capas) na lista ao lado, em linhas. */
const GROUP_GAP = 0.4;
/** Menor altura de linha da lista embaixo (letra de 11 px na imagem de 1080). */
const MIN_LINE = 18;

/** Altura de sobra para medir o formato Ajustado (nada encosta nela). */
const FIT_PROBE_HEIGHT = 100_000;

export function caixoteLayout(o: CaixoteLayoutOptions): CaixoteLayout {
  const { width, height } = FORMATS[o.format];
  if (height !== null) return layoutIn(o, width, height).layout;
  // Ajustado: mede com altura de sobra e corta a imagem logo depois do conteúdo, com a margem.
  const { blockH } = layoutIn(o, width, FIT_PROBE_HEIGHT);
  const areaTop = MARGIN + (o.hasTitle ? TITLE_BLOCK : 0);
  const fitted = Math.ceil(areaTop + blockH + MARGIN);
  return layoutIn(o, width, fitted).layout;
}

function layoutIn(o: CaixoteLayoutOptions, width: number, height: number): { layout: CaixoteLayout; blockH: number } {
  const margin = MARGIN;
  const top = MARGIN;
  const bottom = MARGIN;
  const all = ARRANGEMENTS[o.arrangement];
  const rows = o.rows ? all.slice(0, Math.max(1, Math.min(all.length, o.rows))) : all;
  const count = rows.reduce((sum, n) => sum + n, 0);
  const gap = GAPS[o.gap];
  const legendMode = effectiveLegend(o.legend, o.arrangement);

  const title = o.hasTitle
    ? { x: margin, baseline: top + TITLE_SIZE, size: TITLE_SIZE, maxWidth: width - margin * 2 }
    : null;
  const contentBottom = height - bottom;
  const areaX = margin;
  const areaY = top + (title ? TITLE_BLOCK : 0);
  const areaW = width - margin * 2;
  const areaH = contentBottom - areaY;

  let gridW: number;
  let gridX: number;
  let blockH: number;
  let legendTop = 0;
  let legendX = areaX;
  let legendW = areaW;
  let lineHeight = 0;
  let columns = 1;

  if (legendMode === "side") {
    const legendMin = Math.round(areaW * 0.36);
    gridW = fitGridWidth(rows, gap, areaW - legendMin - SIDE_GUTTER, areaH);
    gridX = areaX;
    legendX = areaX + gridW + SIDE_GUTTER;
    legendW = areaX + areaW - legendX;
    const gh = gridHeight(rows, gap, gridW);
    // A lista acompanha a altura das capas, sem passar de 34 px por linha.
    lineHeight = Math.min(34, gh / (count + rows.length * GROUP_GAP));
    blockH = gh;
  } else if (legendMode === "below") {
    columns = belowColumns(count);
    const lines = Math.ceil(count / columns);
    // As capas têm prioridade: a lista fica com a sobra, entre 18 px e o tamanho confortável.
    const wanted = 22;
    const spare = areaH - gridHeight(rows, gap, fitGridWidth(rows, gap, areaW, areaH)) - BELOW_GUTTER;
    // A lista nunca passa de 42% da altura (10×10 com espaço largo apertaria demais as capas).
    lineHeight = Math.min(Math.max(MIN_LINE, Math.min(wanted, spare / lines)), (areaH * 0.42) / lines);
    const legendH = lines * lineHeight;
    gridW = fitGridWidth(rows, gap, areaW, areaH - legendH - BELOW_GUTTER);
    gridX = areaX + (areaW - gridW) / 2;
    blockH = gridHeight(rows, gap, gridW) + BELOW_GUTTER + legendH;
    // A lista acompanha a largura das capas; se elas ficaram estreitas, usa a largura toda.
    if (gridW >= areaW * 0.6) {
      legendX = gridX;
      legendW = gridW;
    }
  } else {
    gridW = fitGridWidth(rows, gap, areaW, areaH);
    gridX = areaX + (areaW - gridW) / 2;
    blockH = gridHeight(rows, gap, gridW);
  }

  // Capas e lista ficam no meio do espaço entre o título e o rodapé.
  const gridY = areaY + Math.max(0, (areaH - blockH) / 2);
  const cells: CaixoteCell[] = [];
  let y = gridY;
  let index = 0;
  for (const c of rows) {
    const size = (gridW - gap * (c - 1)) / c;
    for (let k = 0; k < c; k++) cells.push({ index: index++, x: gridX + k * (size + gap), y, size });
    y += size + gap;
  }
  const gridBottom = y - gap;

  let legend: CaixoteLayout["legend"] = null;
  if (legendMode !== "none") {
    const fontSize = Math.max(11, Math.min(20, lineHeight * 0.62));
    const numberW = fontSize * 1.9;
    const lines: LegendLine[] = [];
    if (legendMode === "side") {
      legendTop = gridY;
      let yy = legendTop;
      let k = 0;
      rows.forEach((c, r) => {
        if (r > 0) yy += lineHeight * GROUP_GAP;
        for (let j = 0; j < c; j++, k++) {
          yy += lineHeight;
          lines.push({ index: k, x: legendX, textX: legendX + numberW, y: yy - lineHeight * 0.25, maxWidth: legendW - numberW });
        }
      });
    } else {
      legendTop = gridBottom + BELOW_GUTTER;
      const perColumn = Math.ceil(count / columns);
      const colW = legendW / columns;
      for (let k = 0; k < count; k++) {
        const col = Math.floor(k / perColumn);
        const x = legendX + col * colW;
        const yy = legendTop + lineHeight * ((k % perColumn) + 1) - lineHeight * 0.25;
        lines.push({ index: k, x, textX: x + numberW, y: yy, maxWidth: colW - numberW - 14 });
      }
    }
    legend = { fontSize, lines };
  }

  const layout: CaixoteLayout = {
    width,
    height,
    margin,
    title,
    cells,
    legendMode,
    legend,
    contentBottom,
  };
  return { layout, blockH };
}
