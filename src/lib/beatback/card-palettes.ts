// Cor de cada cartão baixado do Beatback (1620 x 2880), a mesma da cena dos Stories:
// Pilha = terracota, 4 Fases = meia-noite, DNA = vinho, Vinil do Ano = cor da capa do álbum,
// Contracapa = sala escura âmbar. Função pura, com teste em card-palettes.test.ts.

import { hexAlpha } from "@/lib/recap/helpers";
import { PALETTES, paletteById, type Palette, type Rgb } from "@/lib/recap/palettes";
import { THEME } from "@/lib/theme";
import type { BeatbackCardId } from "./cards";
import { sceneColorFrom } from "./scene-color";
import { STORY_THEMES } from "./story-themes";

/** Paleta completa de cartão sobre um fundo liso (cartões e linhas em transparência da tinta). */
export function paletteOnColor(id: string, bg: string, ink: string, accent: string, accentInk: string): Palette {
  return {
    id,
    name: id,
    room: bg,
    card: hexAlpha(ink, 0.08),
    card2: hexAlpha(ink, 0.12),
    line: hexAlpha(ink, 0.22),
    ink,
    inkSoft: hexAlpha(ink, 0.8),
    inkFaint: hexAlpha(ink, 0.62),
    accent,
    accentInk,
  };
}

/** Paleta do cartão `cardId`; `coverRgb` é a cor da capa do álbum do ano (para o Vinil do Ano). */
export function cardPalette(cardId: BeatbackCardId, coverRgb: Rgb | null): Palette {
  if (cardId === "stack") {
    const th = STORY_THEMES.terra;
    return paletteOnColor("terra", th.bg, th.ink, th.accent, th.accentInk);
  }
  if (cardId === "quarters") return paletteById("meia-noite");
  if (cardId === "dna") return paletteById("vinho");
  if (cardId === "genres") {
    const th = STORY_THEMES.lilac;
    return paletteOnColor("lilas-aceso", th.bg, th.ink, th.accent, th.accentInk);
  }
  if (cardId === "pressing") {
    const c = sceneColorFrom(coverRgb, STORY_THEMES.room.bg);
    return c.light
      ? paletteOnColor("capa", c.bg, c.ink, STORY_THEMES.paper.accent, STORY_THEMES.paper.accentInk)
      : paletteOnColor("capa", c.bg, c.ink, THEME.amber, THEME.amberInk);
  }
  return PALETTES[0];
}
