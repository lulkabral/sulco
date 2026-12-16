/**
 * Preferência de tema claro/escuro do site.
 * O padrão é o claro, mesmo com o aparelho no escuro (escolha do dono, 16/12/2026). Se a
 * pessoa tocar no botão de tema, a escolha ("light" ou "dark") fica salva só no localStorage
 * deste navegador.
 * Funções puras com teste em theme-mode.test.ts.
 */

export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "sulco:theme";
export const THEME_EVENT = "sulco-theme-change";

/** Valida um valor lido do localStorage (qualquer coisa inesperada vira null = o padrão, claro). */
export function parseThemeMode(raw: string | null | undefined): ThemeMode | null {
  return raw === "light" || raw === "dark" ? raw : null;
}

/** Tema de quem ainda não escolheu. */
export const DEFAULT_THEME: ThemeMode = "light";

/** Decide qual tema está ativo agora: a escolha salva, ou o claro. */
export function resolveThemeMode(stored: ThemeMode | null): ThemeMode {
  return stored ?? DEFAULT_THEME;
}

/** Cor da barra do navegador no celular em cada tema (o fundo da página). */
export const THEME_COLORS: Record<ThemeMode, string> = { light: "#F4EEE3", dark: "#0B0B0B" };

/** Próximo tema ao tocar no botão. */
export function oppositeTheme(current: ThemeMode): ThemeMode {
  return current === "dark" ? "light" : "dark";
}

/** Põe a cor da barra do navegador (meta theme-color) no tema escolhido. */
export function applyThemeColor(mode: ThemeMode): void {
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    // Só escreve quando muda (quem vigia o <head> não entra em laço).
    if (meta.getAttribute("content") !== THEME_COLORS[mode]) meta.setAttribute("content", THEME_COLORS[mode]);
  }
}

/**
 * Script inline minúsculo para o <head>: aplica o tema salvo antes da primeira pintura
 * da página, evitando o piscar errado ao abrir no tema escolhido. Sem escolha, fica o claro.
 * A barra do navegador acompanha o escuro assim que a meta dela existir.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;if(t==="dark")document.addEventListener("DOMContentLoaded",function(){var m=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<m.length;i++)m[i].setAttribute("content",${JSON.stringify(
  THEME_COLORS.dark,
)});});}}catch(e){}})();`;
