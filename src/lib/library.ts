// As listas de mais ouvidos da pessoa (artistas, músicas e álbuns em cada período), lidas aos
// poucos pela rota /api/lastfm/library e guardadas no navegador durante a visita. As listas são
// as mesmas para qualquer artista: a 1ª ficha busca, as seguintes só procuram o nome nelas.

import { previousMonth } from "@/lib/artist-profile";
import {
  LIBRARY_PAGE,
  LIBRARY_PAGES,
  type LibraryItem,
  type LibraryPage,
  type StandingPeriod,
  type TopType,
} from "@/lib/lastfm/types";
import { createLimiter } from "@/lib/limiter";

/** Começo de uma lista, em ordem de plays. `complete`: é a lista inteira, sem nada depois. */
export type LibraryPrefix = { items: LibraryItem[]; complete: boolean };

/** Chamadas ao mesmo tempo, contando a da própria ficha (regra do projeto: 3 a 4). */
const CONCURRENCY = 4;
/**
 * Quantas páginas de 1.000 pedir adiantadas. As favoritas quase sempre precisam de várias de
 * músicas; já um artista fora da página curta costuma estar logo na 1ª de 1.000.
 */
const LOOKAHEAD: Record<TopType, number> = { tracks: 3, albums: 2, artists: 1 };

type PageRef = { type: TopType; period: StandingPeriod; page: number; short: boolean };

export function createLibrary(username: string) {
  const gate = createLimiter(CONCURRENCY);
  const pages = new Map<string, Promise<LibraryPage>>();

  /** Uma página da lista, pedida uma vez só por visita (falha não fica guardada). */
  function page({ type, period, page: n, short }: PageRef): Promise<LibraryPage> {
    const params = new URLSearchParams({ user: username, type, period });
    if (period === "lastMonth") {
      // O mês anterior vem do gráfico, inteiro de uma vez.
      const { from, to } = previousMonth(new Date());
      params.set("from", String(from));
      params.set("to", String(to));
    } else if (short) params.set("size", "short");
    else params.set("page", String(n));

    const key = params.toString();
    const known = pages.get(key);
    if (known) return known;
    const pending = gate(async () => {
      const res = await fetch(`/api/lastfm/library?${key}`);
      if (!res.ok) throw new Error(`library ${res.status}`);
      return (await res.json()) as LibraryPage;
    });
    pages.set(key, pending);
    pending.catch(() => pages.delete(key));
    return pending;
  }

  /**
   * Lê a lista até `enough` (já achou o que procurava) ou até o fim: primeiro uma página curta
   * (200 itens, ~0,6 s) e, só se precisar, as de 1.000 (~2,4 s cada), várias juntas. `onProgress`
   * recebe cada pedaço novo. Como a lista vem em ordem de plays, o que já foi achado não muda
   * de lugar quando chega mais. Uma página que falhar derruba a leitura (nada de número errado).
   */
  async function read(
    type: TopType,
    period: StandingPeriod,
    enough: (items: LibraryItem[]) => boolean,
    onProgress: (prefix: LibraryPrefix) => void = () => {},
  ): Promise<LibraryPrefix> {
    const short = await page({ type, period, page: 1, short: true });
    let prefix: LibraryPrefix = { items: short.items, complete: short.items.length >= short.total };
    if (prefix.complete || enough(prefix.items)) return prefix;
    onProgress(prefix);

    const last = Math.min(Math.ceil(short.total / LIBRARY_PAGE), LIBRARY_PAGES[type]);
    const ahead = LOOKAHEAD[type];
    const ask = (n: number) => {
      const pending = page({ type, period, page: n, short: false });
      pending.catch(() => {}); // Quem espera a página trata o erro.
      return pending;
    };
    for (let n = 1; n <= Math.min(ahead, last); n++) ask(n);
    const items: LibraryItem[] = [];
    for (let n = 1; n <= last; n++) {
      if (n + ahead - 1 <= last) ask(n + ahead - 1);
      items.push(...(await ask(n)).items);
      prefix = { items: [...items], complete: items.length >= short.total };
      if (enough(prefix.items)) break;
      if (n < last) onProgress(prefix);
    }
    return prefix;
  }

  /** Começa a buscar o que toda ficha de artista usa, sem esperar pelos dados do artista. */
  function warm(): void {
    const first: [TopType, StandingPeriod][] = [
      ["tracks", "overall"],
      ["albums", "overall"],
      ["artists", "overall"],
      ["artists", "1month"],
      ["artists", "7day"],
      ["artists", "12month"],
      ["artists", "lastMonth"],
    ];
    for (const [type, period] of first) page({ type, period, page: 1, short: true }).catch(() => {});
  }

  return { read, warm, gate };
}
export type Library = ReturnType<typeof createLibrary>;

let current: { username: string; library: Library } | null = null;

/** As listas desta visita (só da pessoa aberta; trocar de perfil começa de novo). */
export function libraryOf(username: string): Library {
  if (current?.username !== username) current = { username, library: createLibrary(username) };
  return current.library;
}
