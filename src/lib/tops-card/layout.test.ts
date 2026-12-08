import { describe, expect, it } from "vitest";
import { topsDimensions } from "./layout";

describe("tops-card/layout", () => {
  it("devolve dimensões lógicas e exportadas em 2x para Stories e Quadrado", () => {
    expect(topsDimensions("stories")).toEqual({
      width: 1080,
      height: 1920,
      exportWidth: 2160,
      exportHeight: 3840,
    });
    expect(topsDimensions("square")).toEqual({
      width: 1080,
      height: 1080,
      exportWidth: 2160,
      exportHeight: 2160,
    });
  });
});
