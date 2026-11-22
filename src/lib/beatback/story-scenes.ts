// Roteiro dos Stories do Beatback em tela cheia (components/beatback/BeatbackStory.tsx):
// uma ideia por cena, alternando cores, com o artista e o álbum do ano como clímax.
// Função pura, com teste em story-scenes.test.ts.

import type { BeatbackCardId } from "./cards";
import type { StoryThemeId } from "./story-themes";

export type StorySceneId =
  | "opening"
  | "total"
  | "quarters"
  | "stack"
  | "duel"
  | "dna"
  | "genres"
  | "artist"
  | "topArtists"
  | "album"
  | "topTracks"
  | "backsleeve";

/** O que o roteiro precisa saber dos dados para pular cenas sem conteúdo. */
export type StoryAvailability = {
  hasQuarters: boolean;
  hasDuel: boolean;
  hasGenres: boolean;
  hasArtist: boolean;
  topArtistsCount: number;
  hasAlbum: boolean;
  topTracksCount: number;
};

/** Cenas na ordem, pulando as que ficariam vazias (ex.: sem 2025 não há duelo). */
export function storyScenesFor(a: StoryAvailability): StorySceneId[] {
  const scenes: StorySceneId[] = ["opening", "total"];
  if (a.hasQuarters) scenes.push("quarters");
  scenes.push("stack");
  if (a.hasDuel) scenes.push("duel");
  scenes.push("dna");
  if (a.hasGenres) scenes.push("genres");
  if (a.hasArtist) scenes.push("artist");
  if (a.topArtistsCount >= 3) scenes.push("topArtists");
  if (a.hasAlbum) scenes.push("album");
  if (a.topTracksCount >= 3) scenes.push("topTracks");
  scenes.push("backsleeve");
  return scenes;
}

/** Cor fixa de cada cena (artista e álbum usam a cor da capa; aqui fica a reserva). */
export const SCENE_THEME: Record<StorySceneId, StoryThemeId> = {
  opening: "room",
  total: "amber",
  quarters: "midnight",
  stack: "terra",
  duel: "paper",
  dna: "wine",
  genres: "lilac",
  artist: "terra",
  topArtists: "paper",
  album: "room",
  topTracks: "midnight",
  backsleeve: "room",
};

/** Cartão baixado que combina com cada cena. */
export function cardForScene(id: StorySceneId | undefined): BeatbackCardId {
  if (id === "stack" || id === "total") return "stack";
  if (id === "quarters") return "quarters";
  if (id === "dna") return "dna";
  if (id === "genres") return "genres";
  if (id === "opening" || id === "album") return "pressing";
  return "backsleeve";
}
