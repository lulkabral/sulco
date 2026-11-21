import { describe, expect, it } from "vitest";
import { optedOut, sanitizeUrl } from "./analytics";

const site = "https://www.sulcofm.com.br";

describe("sanitizeUrl", () => {
  it("troca o username por [perfil]", () => {
    expect(sanitizeUrl(`${site}/u/luaulp`)).toBe(`${site}/u/[perfil]`);
    expect(sanitizeUrl(`${site}/u/Fulano_123/qualquer`)).toBe(`${site}/u/[perfil]`);
  });

  it("troca o username também com língua no endereço", () => {
    expect(sanitizeUrl("https://www.sulcofm.com.br/en/u/ana")).toBe("https://www.sulcofm.com.br/en/u/[perfil]");
    expect(sanitizeUrl("https://www.sulcofm.com.br/es/u/ana?period=2026")).toBe("https://www.sulcofm.com.br/es/u/[perfil]");
    expect(sanitizeUrl("https://www.sulcofm.com.br/en")).toBe("https://www.sulcofm.com.br/en");
  });

  it("descarta parâmetros e âncora", () => {
    expect(sanitizeUrl(`${site}/u/luaulp?tab=grid&period=2026-10`)).toBe(`${site}/u/[perfil]`);
    expect(sanitizeUrl(`${site}/u?username=luaulp`)).toBe(`${site}/u`);
    expect(sanitizeUrl(`${site}/?x=1#topo`)).toBe(`${site}/`);
  });

  it("troca o username também nas rotas do Beatback e limpa parâmetros do B2B", () => {
    expect(sanitizeUrl(`${site}/beatback/u/luaulp`)).toBe(`${site}/beatback/u/[perfil]`);
    expect(sanitizeUrl(`${site}/en/beatback/u/ana`)).toBe(`${site}/en/beatback/u/[perfil]`);
    expect(sanitizeUrl(`${site}/es/beatback/u/ana?slide=3`)).toBe(`${site}/es/beatback/u/[perfil]`);
    expect(sanitizeUrl(`${site}/beatback/b2b?a=luaulp&b=ana`)).toBe(`${site}/beatback/b2b`);
  });

  it("mantém as outras páginas", () => {
    expect(sanitizeUrl(`${site}/privacidade`)).toBe(`${site}/privacidade`);
    expect(sanitizeUrl(`${site}/beatback`)).toBe(`${site}/beatback`);
  });

  it("endereço inválido não é enviado", () => {
    expect(sanitizeUrl("não é url")).toBeNull();
  });
});

describe("optedOut", () => {
  it("respeita Do Not Track e Global Privacy Control", () => {
    expect(optedOut({ doNotTrack: "1" })).toBe(true);
    expect(optedOut({ globalPrivacyControl: true })).toBe(true);
    expect(optedOut({ doNotTrack: "0", globalPrivacyControl: false })).toBe(false);
    expect(optedOut(undefined)).toBe(false);
  });
});
