// Escolhas da pessoa para a imagem (formato, cor, números), guardadas só no navegador
// dela (localStorage). Não é cookie e nunca vai para o servidor.

import { parseVinylChoice, type VinylChoice } from "@/lib/vinyl-choice";
import { DEFAULT_LAYOUT, isLayoutId, PRESS_STYLES, type PressStyle, type RecapLayoutId } from "./draw";
import { isNumbersMode, type NumbersMode } from "./numbers";
import { COVER_PALETTE_ID, DEFAULT_PALETTE_ID } from "./palettes";
import { ALL_PALETTES } from "./press-palettes";

export type RecapPrefs = {
  layout: RecapLayoutId;
  paletteId: string;
  /** Cor do formato Prensagem, guardada à parte (como cada pôster do Beatback guarda a sua). */
  pressPaletteId: string;
  /** Pôster da Prensagem: Prensagem (disco ao lado) ou Selo (disco grande vindo de cima). */
  pressStyle: PressStyle;
  /** Números na imagem: nenhum, scrobbles, minutos ou os dois. */
  numbers: NumbersMode;
  /** Cor do disco no formato Toca-discos. */
  vinylChoice: VinylChoice;
  /** Mostrar o @ do Last.fm na imagem e no nome do arquivo (ligado por padrão). */
  showUsername: boolean;
};

export const DEFAULT_PREFS: RecapPrefs = {
  layout: DEFAULT_LAYOUT,
  paletteId: DEFAULT_PALETTE_ID,
  pressPaletteId: DEFAULT_PALETTE_ID,
  pressStyle: "press",
  numbers: "none",
  vinylChoice: "classic",
  showUsername: true,
};

const KEY = "recap-prefs";
const EVENT = "recap-prefs-change";

/**
 * Lê as escolhas a partir do texto guardado. Qualquer coisa estranha volta ao padrão.
 * Pura (recebe o texto), para dar para testar.
 */
export function parsePrefs(raw: string | null): RecapPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof RecapPrefs, unknown>> & {
      coloredVinyl?: unknown;
      showNumbers?: unknown;
    };
    const validPalette =
      data.paletteId === COVER_PALETTE_ID || ALL_PALETTES.some((p) => p.id === data.paletteId);
    const validPress =
      data.pressPaletteId === COVER_PALETTE_ID ||
      ALL_PALETTES.some((p) => p.id === data.pressPaletteId);
    return {
      layout: isLayoutId(data.layout) ? data.layout : DEFAULT_PREFS.layout,
      paletteId: validPalette ? (data.paletteId as string) : DEFAULT_PREFS.paletteId,
      pressPaletteId: validPress ? (data.pressPaletteId as string) : DEFAULT_PREFS.pressPaletteId,
      pressStyle: PRESS_STYLES.includes(data.pressStyle as PressStyle) ? (data.pressStyle as PressStyle) : DEFAULT_PREFS.pressStyle,
      numbers: parseNumbers(data.numbers, data.showNumbers),
      vinylChoice: parseVinylChoice(data.vinylChoice, data.coloredVinyl),
      showUsername: typeof data.showUsername === "boolean" ? data.showUsername : DEFAULT_PREFS.showUsername,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Modo dos números; a chave antiga (showNumbers: true/false) vira "os dois"/"nenhum". */
function parseNumbers(numbers: unknown, legacy: unknown): NumbersMode {
  if (isNumbersMode(numbers)) return numbers;
  if (legacy === true) return "both";
  return DEFAULT_PREFS.numbers;
}

/** Texto guardado (ou null). O navegador pode bloquear o acesso: aí, null. */
export function readPrefsRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function savePrefs(prefs: RecapPrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Sem armazenamento (aba anônima, bloqueio): a escolha vale só nesta visita.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Para `useSyncExternalStore`: avisa quando as escolhas mudam (nesta aba ou em outra). */
export function subscribePrefs(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
