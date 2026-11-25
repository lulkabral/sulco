import type { Locale } from "../config";
import { beatbackEn } from "./en";
import { beatbackEs } from "./es";
import { beatbackPt, type BeatbackDict } from "./pt";

export type { BeatbackDict };

/** Dicionários exclusivos do Beatback 2026 (carregados só nas rotas /beatback/*). */
export const BEATBACK_DICTS: Record<Locale, BeatbackDict> = {
  pt: beatbackPt,
  en: beatbackEn,
  es: beatbackEs,
};
