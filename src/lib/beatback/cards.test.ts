import { describe, expect, it } from "vitest";
import { b2bFilename, BEATBACK_CARD_HEIGHT, BEATBACK_CARD_WIDTH, beatbackFilename } from "./cards";

describe("beatback/cards", () => {
  it("mantém proporção 9:16 em 1620 x 2880 px (igual ao recap e à grade Stories)", () => {
    expect(BEATBACK_CARD_WIDTH).toBe(1620);
    expect(BEATBACK_CARD_HEIGHT).toBe(2880);
  });

  it("gera nomes de arquivo limpos para Beatback e B2B", () => {
    expect(beatbackFilename("Luan_PC", "backsleeve", 2026)).toBe("sulco-beatback-2026-backsleeve-luan_pc.png");
    expect(beatbackFilename("user/weird?", "pressing", 2026)).toBe("sulco-beatback-2026-pressing-userweird.png");
    expect(b2bFilename("Ana-1", "Bia_2", 2026)).toBe("sulco-b2b-2026-ana-1-bia_2.png");
  });
});
