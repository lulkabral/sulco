/**
 * Vitrine da página inicial: os álbuns escolhidos a dedo em src/data/vitrine.json
 * (como o banner do X). Confira com `npm run vitrine` antes de publicar.
 * Função pura, com teste em showcase.test.ts.
 */

/**
 * Até 12 álbuns, todos viram discos na prateleira da página inicial. A grade 3x3 de amostra
 * do palco usa os 9 primeiros (com menos de 9, repete capa).
 */
export const SHOWCASE_MAX = 12;
/** Quantos álbuns viram discos na faixa da página inicial (todos os da vitrine). */
export const SHELF_MAX = SHOWCASE_MAX;
/** Com menos que isso, a grade 3x3 de amostra do palco repete capas. */
export const SHOWCASE_GRID = 9;

/** Legenda da vitrine (cabeçalho da prateleira): no máximo 5 palavras (docs/MARCA.md). */
export const HAND_MAX_WORDS = 5;

/** Quantas palavras tem o texto (a setinha "↑" não conta). */
export function wordCount(text: string): number {
  return text.replace(/[↑]/g, " ").split(/\s+/).filter(Boolean).length;
}

export type ShowcaseItem = { artist: string; album: string };
/** `caption`: legenda em português; `captionEn`/`captionEs`: opcionais (sem elas, vale a padrão de cada língua). */
export type Showcase = { caption: string; captionEn: string; captionEs: string; items: ShowcaseItem[] };

/** Lê e limpa o JSON da vitrine. Item sem artista ou sem álbum fica de fora; passa de SHOWCASE_MAX, corta. */
export function parseShowcase(data: unknown): Showcase {
  const d = (data ?? {}) as { legenda?: unknown; legenda_en?: unknown; legenda_es?: unknown; itens?: unknown };
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const items = (Array.isArray(d.itens) ? d.itens : [])
    .map((it) => {
      const o = (it ?? {}) as { artista?: unknown; album?: unknown };
      return {
        artist: typeof o.artista === "string" ? o.artista.trim() : "",
        album: typeof o.album === "string" ? o.album.trim() : "",
      };
    })
    .filter((it) => it.artist !== "" && it.album !== "")
    .slice(0, SHOWCASE_MAX);
  return { caption: text(d.legenda), captionEn: text(d.legenda_en), captionEs: text(d.legenda_es), items };
}
