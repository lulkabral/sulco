import { getI18n } from "../server";
import { BEATBACK_DICTS } from "./index";

/** Textos do Beatback 2026 para páginas e metadados no servidor. */
export async function getBeatbackI18n() {
  const base = await getI18n();
  return { ...base, b: BEATBACK_DICTS[base.lang] };
}
