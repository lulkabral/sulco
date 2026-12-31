import { describe, expect, it, vi } from "vitest";
import { createImageBatcher, imagesUrl } from "./image-batch";

const names = (url: string) => new URLSearchParams(url.split("?")[1]).getAll("artist");

describe("imagesUrl", () => {
  it("repete artist (e album) na ordem dos itens, com & e acentos protegidos", () => {
    expect(imagesUrl([{ artist: "Simon & Garfunkel" }, { artist: "Björk" }])).toBe(
      "/api/lastfm/images?artist=Simon+%26+Garfunkel&artist=Bj%C3%B6rk",
    );
    expect(imagesUrl([{ artist: "Lorde", album: "Melodrama" }])).toBe("/api/lastfm/images?artist=Lorde&album=Melodrama");
  });
});

describe("createImageBatcher", () => {
  it("100 artistas viram 10 pedidos, um de cada vez, e cada um recebe a sua foto", async () => {
    let active = 0;
    let most = 0;
    const load = vi.fn(async (url: string) => {
      most = Math.max(most, ++active);
      await Promise.resolve();
      active--;
      return names(url).map((n) => `foto ${n}`);
    });
    const find = createImageBatcher(load);
    const found = await Promise.all(Array.from({ length: 100 }, (_, i) => find({ artist: `A${i}` })));
    expect(load).toHaveBeenCalledTimes(10);
    expect(most).toBe(1);
    expect(found).toEqual(Array.from({ length: 100 }, (_, i) => `foto A${i}`));
  });

  it("não mistura artistas e álbuns no mesmo pedido nem repete quem já foi pedido", async () => {
    const load = vi.fn(async (url: string) => names(url).map(() => "ok"));
    const find = createImageBatcher(load);
    await Promise.all([find({ artist: "Lorde" }), find({ artist: "Lorde", album: "Melodrama" }), find({ artist: "Lorde" })]);
    await find({ artist: "Lorde" });
    expect(load.mock.calls.map(([url]) => url)).toEqual([
      "/api/lastfm/images?artist=Lorde",
      "/api/lastfm/images?artist=Lorde&album=Melodrama",
    ]);
  });

  it("lote que falha vira null e pode ser pedido de novo", async () => {
    const load = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("rede")).mockResolvedValue(["ok"]);
    const find = createImageBatcher(load);
    expect(await find({ artist: "Björk" })).toBeNull();
    expect(await find({ artist: "Björk" })).toBeNull();
    expect(await find({ artist: "Björk" })).toBe("ok");
  });
});
