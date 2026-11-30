// Altura do nome do item nº 01 nos cards de Tops.
// O bloco do nº 01 (selo, nome, artista, reproduções) tem uma altura reservada no layout.
// Quando o nome quebra em várias linhas, o bloco pode passar dessa altura e cobrir o divisor
// "#02 — #05". Estas funções calculam o maior tamanho de fonte que ainda cabe.

/** Altura do nome: a primeira linha ocupa `firstFactor` × px e cada linha extra, `lineFactor` × px. */
export function heroTitleHeight(px: number, lineCount: number, firstFactor: number, lineFactor: number): number {
  const extra = Math.max(0, lineCount - 1);
  return Math.round(px * firstFactor) + extra * Math.round(px * lineFactor);
}

/**
 * Maior tamanho de fonte (em px) cujo nome, com `lineCount` linhas, cabe em `availH`.
 * Nunca devolve menos que `floorPx`, para o nome não sumir em casos extremos.
 */
export function maxHeroNameSize(
  availH: number,
  lineCount: number,
  firstFactor: number,
  lineFactor: number,
  floorPx = 20,
): number {
  const lines = Math.max(1, lineCount);
  let px = Math.ceil(availH / (firstFactor + lineFactor * (lines - 1))) + 1;
  while (px > floorPx && heroTitleHeight(px, lines, firstFactor, lineFactor) > availH) px -= 1;
  return Math.max(floorPx, px);
}
