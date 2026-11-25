"use client";

import { useI18n } from "../client";
import { BEATBACK_DICTS } from "./index";

/** Hook de textos para os componentes do Beatback 2026 (mantém o dicionário fora da home e do perfil). */
export function useBeatbackI18n() {
  const base = useI18n();
  return { ...base, b: BEATBACK_DICTS[base.lang] };
}
