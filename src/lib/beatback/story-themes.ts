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

// ---------------------------------------------------------------------------------------------
// Beatback 2026, versão aprovada (protótipo v20, docs/beatback/PLANO-BEATBACK.md, seção 2).
// Paleta "Vinil colorido": substitui as cores antigas acima (que saem na etapa 8, junto com o
// BeatbackStory antigo). O preto amarronzado #14110E não entra nas cenas novas.
// ---------------------------------------------------------------------------------------------

/** Os 8 tokens da paleta "Vinil colorido". */
export const BB = {
  cobalto: "#2B4BFF",
  rosa: "#FF4FA3",
  ambar: "#FFB21E",
  tomate: "#FF5A36",
  turquesa: "#19C8E0",
  lilas: "#B79BFF",
  creme: "#FFF6E8",
  preto: "#0D0D12",
} as const;

/** Fundo da sala em volta da moldura 9:16 no computador. */
export const BB_ROOM = "#08080B";

/**
 * Tema de uma cena: `bg` fundo (cor ou degradê), `ink` texto, `acc` ponto final, números e rótulos,
 * `vin` cor do vinil da cena e da transição, `tg` e `ti` tinta dos títulos e do texto sobre ela,
 * `y26` cor do "2026" nos títulos das listas (sem ele, vale `acc`), `flat` a cor lisa quando
 * `bg` é um degradê (usada nas transições).
 */
export type SceneTheme = {
  bg: string;
  ink: string;
  acc: string;
  vin: string;
  tg: string;
  ti: string;
  y26?: string;
  flat?: string;
};

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;

/**
 * Temas por cena (`PT` no protótipo). `track`, `artist` e `hidden` trazem cores de exemplo:
 * no site, elas vêm da capa ou da foto (sceneColorFrom + sampleCoverRgb), nas etapas 4 a 6.
 */
export const SCENE_THEMES = {
  cob: { bg: cobalto, ink: creme, acc: ambar, vin: rosa, tg: ambar, ti: cobalto, y26: ambar },
  preto: { bg: preto, ink: creme, acc: ambar, vin: rosa, tg: ambar, ti: preto },
  cult: { bg: preto, ink: creme, acc: lilas, vin: rosa, tg: lilas, ti: preto },
  amb: { bg: ambar, ink: preto, acc: preto, vin: cobalto, tg: preto, ti: ambar },
  creme: { bg: creme, ink: preto, acc: tomate, vin: cobalto, tg: preto, ti: creme, y26: tomate },
  tom: { bg: tomate, ink: preto, acc: creme, vin: turquesa, tg: preto, ti: tomate, y26: creme },
  turq: { bg: turquesa, ink: preto, acc: preto, vin: rosa, tg: preto, ti: turquesa },
  lil: { bg: lilas, ink: preto, acc: preto, vin: rosa, tg: preto, ti: lilas, y26: cobalto },
  rosa: { bg: rosa, ink: preto, acc: preto, vin: cobalto, tg: preto, ti: rosa },
  track: {
    flat: "#2b3f63",
    bg: "linear-gradient(180deg,#2b3f63 0 41%,#cfd6de 41% 77%,#2b3f63 77%)",
    ink: creme,
    acc: ambar,
    vin: rosa,
    tg: creme,
    ti: "#2b3f63",
  },
  artist: {
    flat: "#4f4a14",
    bg: "linear-gradient(172deg,#77701c 0%,#35310f 55%,#0D0D12 100%)",
    ink: creme,
    acc: ambar,
    vin: cobalto,
    tg: ambar,
    ti: preto,
  },
  hidden: {
    flat: "#08080B",
    bg: "linear-gradient(180deg,#08080B 0 66%,#1f3d2b 66%)",
    ink: creme,
    acc: ambar,
    vin: cobalto,
    tg: ambar,
    ti: "#08080B",
  },
} satisfies Record<string, SceneTheme>;

export type SceneThemeId = keyof typeof SCENE_THEMES;

/** Fundos claros da paleta: sobre eles, o logo do topo usa tinta escura. */
const LIGHT_BGS: ReadonlySet<string> = new Set([ambar, creme, turquesa, lilas, rosa, tomate]);

/** O fundo da cena é claro (âmbar, creme, turquesa, lilás, rosa ou tomate)? */
export function isLightSceneBg(theme: SceneTheme): boolean {
  return LIGHT_BGS.has((theme.flat ?? theme.bg).toUpperCase());
}

/** Cores do logo do topo sobre a cena: disco âmbar com "s" escuro, ou o contrário nos fundos claros. */
export function logoColorsFor(theme: SceneTheme): { disc: string; ink: string } {
  return isLightSceneBg(theme) ? { disc: preto, ink: ambar } : { disc: ambar, ink: preto };
}
