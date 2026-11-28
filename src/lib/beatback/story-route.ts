// Roteiro do Beatback 2026: as 17 faixas e a faixa escondida, com lado, tema, tempos e a
// transição de saída (docs/beatback/PLANO-BEATBACK.md, seções 4 e 7). As regras de pular cena
// entram na etapa 7.

import type { StoryStep } from "./player";
import type { TransitionKind } from "./transitions";

/** Saída de uma cena: vale só quando a próxima é a do roteiro completo (sem cena pulada no meio). */
export type StoryExit = { kind: TransitionKind; share?: string };

export type RouteStep = StoryStep & { out?: StoryExit };

export const STORY_ROUTE = [
  { id: "agulha", side: "opening", theme: "cob", dur: [null], out: { kind: "disc" } },
  { id: "primeira", side: "opening", theme: "preto", dur: [2600, 2800, 6000], out: { kind: "match" } },
  { id: "total", side: "sideA", theme: "amb", dur: [2600, 3000, 6000], out: { kind: "mergulho" } },
  { id: "pilha", side: "sideA", theme: "creme", dur: [2600, 3600, 6500], out: { kind: "giro" } },
  { id: "loop", side: "sideA", theme: "tom", dur: [2600, 3400, 6000], out: { kind: "risca" } },
  { id: "passaporte", side: "sideA", theme: "turq", dur: [2400, 2800, 3000, 6000], out: { kind: "voo" } },
  { id: "generos", side: "sideA", theme: "lil", dur: [2600, 4200, 6500], out: { kind: "sulco" } },
  { id: "cult", side: "sideA", theme: "cult", dur: [2400, 3000, 2200, 6500], out: { kind: "disc" } },
  { id: "virar", side: "break", theme: "cob", dur: [2400, 3200], out: { kind: "disc" } },
  { id: "top", side: "sideB", theme: "creme", dur: [2400, 1800, 1800, 1800, 1800, 6500], out: { kind: "push", share: "k1" } },
  { id: "musica", side: "sideB", theme: "track", dur: [2200, 2600, 6500], out: { kind: "braco" } },
  { id: "palpite", side: "sideB", theme: "creme", dur: [null, 4500], out: { kind: "push", share: "art" } },
  { id: "artista", side: "sideB", theme: "artist", dur: [3000, 3000, 3000, 6500], out: { kind: "disc" } },
  { id: "escalacao", side: "sideB", theme: "rosa", dur: [2200, 1400, 1300, 1300, 1600, 6500], out: { kind: "capa" } },
  { id: "estante", side: "sideB", theme: "tom", dur: [2200, 2200, 2000, 6500], out: { kind: "tinta" } },
  { id: "cores", side: "sideB", theme: "preto", dur: [2600, 3000, 8000], out: { kind: "disc" } },
  { id: "fim", side: "backCover", theme: "preto", dur: [2600, 2800, null], out: { kind: "disc" } },
  { id: "escondida", side: "hidden", theme: "hidden", dur: [2400, 2600, 3200, null] },
] as const satisfies readonly RouteStep[];

export type StorySceneKey = (typeof STORY_ROUTE)[number]["id"];

/**
 * Qual transição usar entre duas cenas da história já filtrada:
 * - voltar sempre desliza para a direita;
 * - a saída da cena só vale quando a próxima é a vizinha no roteiro completo;
 * - se houve cena pulada no meio (ou um salto, como "Ver de novo"), cai em "rótulo no prato".
 */
export function transitionFor(fromId: string, toId: string, back: boolean): StoryExit & { dir?: 1 | -1 } {
  if (back) return { kind: "push", dir: -1 };
  const i = STORY_ROUTE.findIndex((s) => s.id === fromId);
  const step: RouteStep | undefined = STORY_ROUTE[i];
  if (step?.out && STORY_ROUTE[i + 1]?.id === toId) return step.out;
  return { kind: "label" };
}
