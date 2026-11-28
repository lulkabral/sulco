// Roteiro do Beatback 2026: as 17 faixas e a faixa escondida, com lado, tema e tempos
// (docs/beatback/PLANO-BEATBACK.md, seção 4). As regras de pular cena entram na etapa 7.

import type { StoryStep } from "./player";

export const STORY_ROUTE = [
  { id: "agulha", side: "opening", theme: "cob", dur: [null] },
  { id: "primeira", side: "opening", theme: "preto", dur: [2600, 2800, 6000] },
  { id: "total", side: "sideA", theme: "amb", dur: [2600, 3000, 6000] },
  { id: "pilha", side: "sideA", theme: "creme", dur: [2600, 3600, 6500] },
  { id: "loop", side: "sideA", theme: "tom", dur: [2600, 3400, 6000] },
  { id: "passaporte", side: "sideA", theme: "turq", dur: [2400, 2800, 3000, 6000] },
  { id: "generos", side: "sideA", theme: "lil", dur: [2600, 4200, 6500] },
  { id: "cult", side: "sideA", theme: "cult", dur: [2400, 3000, 2200, 6500] },
  { id: "virar", side: "break", theme: "cob", dur: [2400, 3200] },
  { id: "top", side: "sideB", theme: "creme", dur: [2400, 1800, 1800, 1800, 1800, 6500] },
  { id: "musica", side: "sideB", theme: "track", dur: [2200, 2600, 6500] },
  { id: "palpite", side: "sideB", theme: "creme", dur: [null, 2800] },
  { id: "artista", side: "sideB", theme: "artist", dur: [3000, 3000, 3000, 6500] },
  { id: "escalacao", side: "sideB", theme: "cob", dur: [2200, 1400, 1300, 1300, 1600, 6500] },
  { id: "estante", side: "sideB", theme: "tom", dur: [2200, 2200, 2000, 6500] },
  { id: "cores", side: "sideB", theme: "preto", dur: [2600, 3000, 8000] },
  { id: "fim", side: "backCover", theme: "preto", dur: [2600, 2800, null] },
  { id: "escondida", side: "hidden", theme: "hidden", dur: [2400, 2600, 3200, null] },
] as const satisfies readonly StoryStep[];

export type StorySceneKey = (typeof STORY_ROUTE)[number]["id"];
