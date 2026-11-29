import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const fetchMock = vi.fn();

vi.mock("@/lib/preview/server", () => ({
  PREVIEW_CACHE_SECONDS: 900,
  fetchDeezerPreview: (...args: unknown[]) => fetchMock(...args),
}));

import { GET, POST } from "./route";

describe("/api/preview", () => {
  it("GET devolve 400 sem artist ou track", async () => {
    const res = await GET(new NextRequest("http://localhost:3000/api/preview?artist=Madonna"));
    expect(res.status).toBe(400);
  });

  it("POST valida corpo, tamanho mínimo e máximo (20)", async () => {
    const empty = await POST(
      new NextRequest("http://localhost:3000/api/preview", {
        method: "POST",
        body: JSON.stringify({ tracks: [] }),
      }),
    );
    expect(empty.status).toBe(400);

    const tooMany = await POST(
      new NextRequest("http://localhost:3000/api/preview", {
        method: "POST",
        body: JSON.stringify({ tracks: Array.from({ length: 21 }, (_, i) => ({ artist: "A", track: `T${i}` })) }),
      }),
    );
    expect(tooMany.status).toBe(400);
  });

  it("POST deduplica faixas iguais e devolve resultados na mesma ordem", async () => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (artist: string, track: string) =>
      artist === "Madonna"
        ? { previewUrl: "https://cdnt-preview.dzcdn.net/a.mp3", link: null, title: track, artist }
        : null,
    );

    const res = await POST(
      new NextRequest("http://localhost:3000/api/preview", {
        method: "POST",
        body: JSON.stringify({
          tracks: [
            { artist: "Madonna", track: "Vogue" },
            { artist: "Desconhecido", track: "Nada" },
            { artist: "madonna", track: "vogue" },
          ],
        }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { results: ({ title: string } | null)[] };
    expect(body.results).toHaveLength(3);
    expect(body.results[0]?.title).toBe("Vogue");
    expect(body.results[1]).toBeNull();
    expect(body.results[2]?.title).toBe("Vogue");
    // "Madonna / Vogue" foi pedida duas vezes mas buscada uma só vez na Deezer.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
