import type { RecapLayoutId } from "./draw";

/**
 * Quantas capas (a partir da nº 1) entram no desenho de cada formato. A aba Recap só baixa
 * essas; trocar de formato baixa as que faltarem. Ao mudar um layout, conferir este número.
 * A Prensagem mostra só a capa nº 1, mas tira as cores do vinil de todas.
 */
const COVERS_IN_LAYOUT: Record<RecapLayoutId, number> = {
  "toca-discos": 3,
  lineup: 3,
  classico: 5,
  mosaico: 9,
  prensagem: 9,
};

/** Quantas capas baixar para o formato, dado quantos álbuns o período tem. */
export function coversNeeded(layout: RecapLayoutId, albumCount: number): number {
  return Math.min(COVERS_IN_LAYOUT[layout], albumCount);
}
