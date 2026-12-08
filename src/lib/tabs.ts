import { localePath, type Locale } from "@/i18n/config";

/** Abas da página do usuário (os nomes mostrados ficam no dicionário: profile.tabs). */
export const TABS = [
  { value: "overview", label: "Visão geral" },
  { value: "recap", label: "Recap" },
  { value: "grade", label: "Grade" },
  { value: "tops", label: "Tops" },
  { value: "caixote", label: "Caixote" },
] as const;

export type Tab = (typeof TABS)[number]["value"];

/** Aba que abre quando o endereço não diz qual: a Visão geral (as estatísticas). */
export const DEFAULT_TAB: Tab = "overview";

/** Lê o `?tab=` do endereço. Valor ausente ou desconhecido vira a Visão geral. */
export function parseTab(raw: string | string[] | undefined): Tab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return TABS.find((t) => t.value === value)?.value ?? DEFAULT_TAB;
}

/**
 * Monta o endereço da página do usuário. Só põe no endereço o que difere do padrão,
 * para não "fixar" um período que a pessoa não escolheu.
 */
export function userPageHref(
  username: string,
  tab: Tab,
  period?: string,
  lang: Locale = "pt",
  card?: string,
): string {
  const params = new URLSearchParams();
  if (tab !== DEFAULT_TAB) params.set("tab", tab);
  if (period) params.set("period", period);
  if (tab === "tops" && card) params.set("card", card);
  const query = params.toString();
  return localePath(lang, `/u/${encodeURIComponent(username)}${query ? `?${query}` : ""}`);
}
