import { afterEach, describe, expect, it, vi } from "vitest";
import { loadScrobblesUpTo } from "./month-loader";

const RANGE = { from: 1000, to: 2000 };
const signal = new AbortController().signal;

/** Finge a rota /api/lastfm/scrobbles com `total` scrobbles; devolve as páginas pedidas, na ordem. */
function fakeRoute(total: number) {
  const asked: number[] = [];
  let active = 0;
  let most = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    const page = Number(new URL(url, "http://x").searchParams.get("page"));
    asked.push(page);
    most = Math.max(most, ++active);
    await new Promise((r) => setTimeout(r, 1));
    active--;
    const count = Math.max(0, Math.min(200, total - (page - 1) * 200));
    const tracks = Array.from({ length: count }, (_, i) => ({ name: `m${(page - 1) * 200 + i}`, artist: "a", playedAt: 1500 }));
    return Response.json({ page, totalPages: Math.ceil(total / 200), total, tracks });
  });
  return { asked, most: () => most };
}

afterEach(() => vi.unstubAllGlobals());

describe("loadScrobblesUpTo", () => {
  it("com o total certo, traz tudo na ordem, sem repetir e no máximo 3 por vez", async () => {
    const route = fakeRoute(1050);
    const list = await loadScrobblesUpTo("x", RANGE, 25, signal, 1050);
    expect(list?.map((s) => s.name)).toEqual(Array.from({ length: 1050 }, (_, i) => `m${i}`));
    expect([...route.asked].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(route.most()).toBe(3);
  });

  it("total menor que o real (ou desconhecido): busca as páginas que faltam", async () => {
    for (const expected of [0, 300]) {
      fakeRoute(1050);
      expect(await loadScrobblesUpTo("x", RANGE, 25, signal, expected)).toHaveLength(1050);
    }
  });

  it("total maior que o real: nada repetido", async () => {
    fakeRoute(350);
    expect(await loadScrobblesUpTo("x", RANGE, 25, signal, 900)).toHaveLength(350);
  });

  it("passou do limite de páginas: só pergunta a 1ª e desiste", async () => {
    const route = fakeRoute(6000);
    expect(await loadScrobblesUpTo("x", RANGE, 25, signal, 6000)).toBeNull();
    expect(route.asked).toEqual([1]);
  });

  it("período sem nada", async () => {
    fakeRoute(0);
    expect(await loadScrobblesUpTo("x", RANGE, 25, signal, 0)).toEqual([]);
  });
});
