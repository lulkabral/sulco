// Barra de "Baixar" presa no rodapé do celular, enquanto a pessoa mexe nos ajustes do palco.

/** Fração da altura da tela que o palco ainda precisa ocupar para a barra continuar aparecendo. */
export const STAGE_DOCK_MIN_SHARE = 0.55;

/**
 * A barra aparece quando:
 * - os botões normais (embaixo da imagem) já passaram para cima da tela; e
 * - o palco ainda ocupa mais da metade de cima da tela. Quando as listas que vêm depois
 *   dele passam a ocupar quase metade da tela, a barra sai do caminho.
 *
 * Antes de rolar até os botões, a barra não aparece: os botões normais vêm logo em seguida.
 */
export function stageDockVisible(buttonsBottom: number, stageBottom: number, viewportHeight: number): boolean {
  return buttonsBottom < 0 && stageBottom > viewportHeight * STAGE_DOCK_MIN_SHARE;
}
