import { describe, expect, it } from "vitest";
import { computeB2B } from "./b2b";

describe("beatback/b2b", () => {
  it("calcula alta sintonia quando os dois têm gostos muito parecidos", () => {
    const a = [
      { name: "ROSALÍA", playcount: 400 },
      { name: "Charli xcx", playcount: 300 },
      { name: "Milo J", playcount: 200 },
      { name: "Gal Costa", playcount: 100 },
    ];
    const b = [
      { name: "ROSALÍA", playcount: 350 },
      { name: "Charli xcx", playcount: 250 },
      { name: "Milo j", playcount: 150 }, // diferença de maiúscula
      { name: "Tinashe", playcount: 120 },
    ];
    const res = computeB2B(a, 1000, b, 870);
    expect(res.score).toBeGreaterThanOrEqual(78);
    expect(res.tier).toBe("soulmates");
    expect(res.sharedCount).toBe(3);
    expect(res.shared[0].name).toBe("ROSALÍA");
    expect(res.swap.fromAtoB?.name).toBe("Gal Costa");
    expect(res.swap.fromBtoA?.name).toBe("Tinashe");
  });

  it("devolve 0% e tier opposites quando não há nenhum artista em comum", () => {
    const a = [{ name: "Artista A", playcount: 200 }];
    const b = [{ name: "Artista B", playcount: 300 }];
    const res = computeB2B(a, 200, b, 300);
    expect(res.score).toBe(0);
    expect(res.tier).toBe("opposites");
    expect(res.shared).toEqual([]);
    expect(res.swap.fromAtoB?.name).toBe("Artista A");
    expect(res.swap.fromBtoA?.name).toBe("Artista B");
  });
});
