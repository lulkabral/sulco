import { afterEach, describe, expect, it, vi } from "vitest";
import { createLibrary } from "./library";

/** Finge a rota /api/lastfm/library com uma lista de `total` músicas ("m0", "m1"...). */
function fakeRoute(total: number, failOn: (page: string) => boolean = () => false) {
  const asked: string[] = [];
  let active = 0;
  const stats = { most: 0 };
  vi.stubGlobal("fetch", async (url: string) => {
    const params = new URL(url, "http://x").searchParams;
    const short = params.get("size") === "short";
    const label = params.get("period") === "lastMonth" ? "month" : short ? "short" : params.get("page")!;
    asked.push(label);
    stats.most = Math.max(stats.most, ++active);
    await new Promise((r) => setTimeout(r, 1));
    active--;
    if (failOn(label)) return Response.json({}, { status: 503 });
    const start = short || label === "month" ? 0 : (Number(label) - 1) * 1000;
    const size = short ? 200 : label === "month" ? total : 1000;
    const items = Array.from({ length: Math.max(0, Math.min(size, total - start)) }, (_, i) => ({
      name: `m${start + i}`,
      artist: "a",
      playcount: total - start - i,
    }));
    return Response.json({ total, items });
  });
  return { asked, stats };
}
const has = (name: string) => (items: { name: string }[]) => items.some((i) => i.name === name);
const never = () => false;

afterEach(() => vi.unstubAllGlobals());

describe("createLibrary", () => {
  it("quem está no topo só precisa da página curta", async () => {
    const { asked } = fakeRoute(8000);
    const list = await createLibrary("x").read("tracks", "overall", has("m150"));
    expect(asked).toEqual(["short"]);
    expect(list).toMatchObject({ complete: false });
  });

  it("lê até o limite de páginas, na ordem e no máximo 4 por vez, avisando cada pedaço", async () => {
    const { asked, stats } = fakeRoute(8000);
    const seen: number[] = [];
    const list = await createLibrary("x").read("tracks", "overall", never, (p) => seen.push(p.items.length));
    expect(list.items.map((i) => i.name)).toEqual(Array.from({ length: 5000 }, (_, i) => `m${i}`));
    expect(list.complete).toBe(false);
    expect(seen).toEqual([200, 1000, 2000, 3000, 4000]);
    expect([...asked].sort()).toEqual(["1", "2", "3", "4", "5", "short"]);
    expect(stats.most).toBeLessThanOrEqual(4);
  });

  it("a 2ª ficha da visita não pede nada de novo", async () => {
    const { asked } = fakeRoute(2500);
    const library = createLibrary("x");
    await library.read("tracks", "overall", never);
    const before = asked.length;
    const list = await library.read("tracks", "overall", never);
    expect(list).toMatchObject({ complete: true });
    expect(list.items).toHaveLength(2500);
    expect(asked).toHaveLength(before);
  });

  it("lista pequena e mês anterior vêm inteiros de uma vez", async () => {
    const { asked } = fakeRoute(120);
    const library = createLibrary("x");
    expect(await library.read("artists", "7day", never)).toMatchObject({ complete: true });
    expect(await library.read("artists", "lastMonth", never)).toMatchObject({ complete: true });
    expect(asked).toEqual(["short", "month"]);
  });

  it("página que falha derruba a leitura, e tentar de novo pede outra vez", async () => {
    let broken = true;
    fakeRoute(2500, (label) => broken && label === "2");
    const library = createLibrary("x");
    await expect(library.read("tracks", "overall", never)).rejects.toThrow();
    broken = false;
    expect((await library.read("tracks", "overall", never)).items).toHaveLength(2500);
  });
});
