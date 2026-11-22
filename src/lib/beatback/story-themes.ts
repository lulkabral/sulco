// Cores das cenas do Beatback em tela cheia: só cores do sulco (docs/MARCA.md) e das paletas
// do recap (src/lib/recap/palettes.ts). As cenas do artista e do álbum usam a cor da capa
// (scene-color.ts). Uma cor por cena, alternando claro e escuro para dar ritmo.

import { paletteById } from "@/lib/recap/palettes";
import { THEME } from "@/lib/theme";

export type StoryTheme = {
  bg: string;
  /** Texto principal. */
  ink: string;
  /** Destaque (números, selos, ponto final). */
  accent: string;
  /** Tinta sobre o destaque. */
  accentInk: string;
  light: boolean;
};

const CREAM = "#FFF9F2"; // terra-ink do site
const PAPER = "#F4EEE3"; // room do modo claro (Papel)
const PAPER_INK = "#191512"; // ink do modo claro
const TERRA = "#B83E16"; // terra do modo claro
const midnight = paletteById("meia-noite");
const wine = paletteById("vinho");
const lilac = paletteById("lilas");

export const STORY_THEMES = {
  room: { bg: "#14110E", ink: CREAM, accent: THEME.amber, accentInk: THEME.amberInk, light: false },
  amber: { bg: THEME.amber, ink: THEME.amberInk, accent: "#14110E", accentInk: THEME.amber, light: true },
  midnight: { bg: midnight.room, ink: midnight.ink, accent: THEME.amber, accentInk: THEME.amberInk, light: false },
  terra: { bg: TERRA, ink: CREAM, accent: "#14110E", accentInk: CREAM, light: false },
  paper: { bg: PAPER, ink: PAPER_INK, accent: TERRA, accentInk: CREAM, light: true },
  wine: { bg: wine.room, ink: wine.ink, accent: wine.accent, accentInk: wine.accentInk, light: false },
  /** Lilás aceso (o destaque da paleta Lilás como fundo): a cena dos gêneros. */
  lilac: { bg: lilac.accent, ink: lilac.accentInk, accent: lilac.room, accentInk: lilac.accent, light: true },
} satisfies Record<string, StoryTheme>;

export type StoryThemeId = keyof typeof STORY_THEMES;

/** Terracota de reserva (cena do artista sem foto). */
export const STORY_TERRA = TERRA;
