import { describe, expect, it } from "vitest";
import { fixAlternatingCase } from "./alternating-case";

describe("fixAlternatingCase", () => {
  it("corrige nome com letras alternadas (Phoebe Bridgers no Last.fm)", () => {
    expect(fixAlternatingCase("lOsT wEeKeNd")).toBe("Lost Weekend");
    expect(fixAlternatingCase("LoSt WeEkEnD")).toBe("Lost Weekend");
    expect(fixAlternatingCase("aNyThInG (dEmO)")).toBe("Anything (Demo)");
  });

  it("não mexe em nomes escritos de propósito ou normais", () => {
    for (const name of ["iPhone", "MoMA", "dEUS", "IZA", "POPSTAR", "Lost Weekend", "lux", "Ao", "xXx", "eBay Rap", "LoL", "Melodrama"]) {
      expect(fixAlternatingCase(name)).toBe(name);
    }
  });

  it("só corrige se todas as palavras alternam", () => {
    expect(fixAlternatingCase("lOsT Weekend")).toBe("lOsT Weekend");
  });
});
