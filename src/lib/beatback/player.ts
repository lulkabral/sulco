// Motor dos Stories do Beatback 2026 (protótipo v20, docs/beatback/PLANO-BEATBACK.md, seções 3 e 4):
// cada cena tem tempos (beats); as barras do topo ficam agrupadas por lado do disco.
// Só funções puras: o componente (BeatbackPlayer) cuida do relógio e do toque.

import type { SceneThemeId } from "./story-themes";

/** Lado do disco em que a cena está. A faixa escondida não tem barra no topo. */
export type StorySide = "opening" | "sideA" | "break" | "sideB" | "backCover" | "hidden";

/** Duração de cada tempo em ms; `null` espera o toque. */
export type BeatDurations = readonly (number | null)[];

export type StoryStep = {
  id: string;
  side: StorySide;
  theme: SceneThemeId;
  dur: BeatDurations;
};

/** Quanto o primeiro tempo espera depois que a cena entra sem transição (ms negativos). */
export const ENTER_DELAY_MS = -250;
/** Segurar por mais que isso pausa, em vez de contar como toque. */
export const HOLD_MS = 230;
/** Toques à esquerda desta fração da largura voltam; à direita, avançam. */
export const BACK_ZONE = 0.33;

/** Um grupo de barras do topo: cenas seguidas do mesmo lado. */
export type ProgressGroup = { side: StorySide; indexes: number[] };

/** Agrupa as cenas por lado, na ordem (a faixa escondida fica de fora). */
export function progressGroups(steps: readonly Pick<StoryStep, "side">[]): ProgressGroup[] {
  const groups: ProgressGroup[] = [];
  steps.forEach((s, i) => {
    if (s.side === "hidden") return;
    const last = groups[groups.length - 1];
    if (last && last.side === s.side) last.indexes.push(i);
    else groups.push({ side: s.side, indexes: [i] });
  });
  return groups;
}

/**
 * Número da faixa mostrado no topo ("faixa 05"): a posição na história já sem as cenas puladas,
 * contada a partir de 1. A faixa escondida não tem número.
 */
export function trackNumber(steps: readonly Pick<StoryStep, "side">[], index: number): number | null {
  if (steps[index]?.side === "hidden") return null;
  return steps.slice(0, index + 1).filter((s) => s.side !== "hidden").length;
}

/**
 * Quanto da barra da cena `i` está cheia (0 a 1), dado em que cena e tempo a pessoa está.
 * Um tempo que espera o toque não enche sozinho; se for o último, a barra fica cheia.
 */
export function barFill(i: number, cur: number, beat: number, elapsed: number, dur: BeatDurations): number {
  if (i < cur) return 1;
  if (i > cur || beat < 0 || dur.length === 0) return 0;
  const d = dur[beat];
  if (d == null && beat === dur.length - 1) return 1;
  const part = d ? Math.min(1, Math.max(0, elapsed / d)) : 0;
  return (beat + part) / dur.length;
}

/** O que um toque à direita faz: passa para o próximo tempo, para a próxima cena ou nada (fim). */
export function nextMove(
  cur: number,
  beat: number,
  dur: BeatDurations,
  total: number,
): "beat" | "scene" | "none" {
  if (beat < dur.length - 1) return "beat";
  return cur < total - 1 ? "scene" : "none";
}

/**
 * Número de prensagem (0001 a 9999) derivado do username, para tudo o que vira imagem: o @
 * nunca vai para o print. É um hash de mão única (FNV-1a), sem volta até o username.
 */
export function pressingNumber(username: string): string {
  let h = 0x811c9dc5;
  for (const ch of username.trim().toLowerCase()) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return String((h % 9999) + 1).padStart(4, "0");
}
