import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GET } from "./route";

describe("GET /og/[...slug]", () => {
  it("devolve 404 com no-store para caminhos fora de /og/[lang] e /og/beatback/[lang]", async () => {
    for (const slug of [["outro", "pt"], ["beatback", "pt", "extra"], []]) {
      const res = await GET(new Request("http://localhost:3000/og"), {
        params: Promise.resolve({ slug }),
      });
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });
});
