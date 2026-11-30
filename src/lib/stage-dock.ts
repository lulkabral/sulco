// Barra de "Baixar" presa no rodapé do celular, enquanto a pessoa mexe nos ajustes do palco.

/** Fração da altura da tela que o palco ainda precisa ocupar para a barra continuar aparecendo. */
export const STAGE_DOCK_MIN_SHARE = 0.55;

/**
 * Faixa de cima da tela onde os botões normais já não contam como "à mão": ela fica coberta
 * pela mini prévia do topo (28% da tela, ver `StagePeek`).
 */
export const STAGE_DOCK_TOP_SHARE = 0.3;

/**
 * A barra aparece quando:
 * - os botões normais (embaixo da imagem) subiram para a faixa de cima da tela (ou saíram dela); e
 * - o palco ainda ocupa mais da metade de cima da tela. Quando as listas que vêm depois
 *   dele passam a ocupar quase metade da tela, a barra sai do caminho.
 *
 * Antes de rolar até os botões, a barra não aparece: os botões normais estão à vista.
 */
export function stageDockVisible(buttonsBottom: number, stageBottom: number, viewportHeight: number): boolean {
  return buttonsBottom < viewportHeight * STAGE_DOCK_TOP_SHARE && stageBottom > viewportHeight * STAGE_DOCK_MIN_SHARE;
}

/** Fração da altura da tela abaixo da qual a imagem grande conta como "fora de vista". */
export const STAGE_PEEK_PREVIEW_SHARE = 0.2;

/**
 * Mini prévia presa no topo do celular. Aparece quando a imagem grande quase saiu por cima
 * (sobra menos de 20% da tela dela) e o palco ainda ocupa mais da metade da tela, a mesma
 * condição da barra do rodapé. Assim, as duas somem juntas quando as listas sobem.
 */
export function stagePeekVisible(previewBottom: number, stageBottom: number, viewportHeight: number): boolean {
  return previewBottom < viewportHeight * STAGE_PEEK_PREVIEW_SHARE && stageBottom > viewportHeight * STAGE_DOCK_MIN_SHARE;
}
