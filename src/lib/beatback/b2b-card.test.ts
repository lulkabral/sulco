import { describe, expect, it } from "vitest";
import { b2bFilename, BEATBACK_CARD_HEIGHT, BEATBACK_CARD_WIDTH } from "./b2b-card";

describe("beatback/b2b-card", () => {
  it("mantém proporção 9:16 em 1620 x 2880 px", () => {
    expect(BEATBACK_CARD_WIDTH).toBe(1620);
    expect(BEATBACK_CARD_HEIGHT).toBe(2880);
  });

  it("gera nome de arquivo limpo para o B2B", () => {
    expect(b2bFilename("Ana-1", "Bia_2", 2026)).toBe("sulco-b2b-2026-ana-1-bia_2.png");
  });
});
