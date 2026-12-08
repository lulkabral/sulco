import { describe, expect, it } from "vitest";
import { albumSharePercent } from "./insights";

describe("albumSharePercent", () => {
  it("calcula a porcentagem do álbum sobre as reproduções do artista e limita em 100%", () => {
    expect(albumSharePercent(307, 319)).toBe(96);
    expect(albumSharePercent(120, 100)).toBe(100);
    expect(albumSharePercent(0, 100)).toBeNull();
    expect(albumSharePercent(50, 0)).toBeNull();
  });
});
