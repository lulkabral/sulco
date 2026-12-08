import { describe, expect, it } from "vitest";
import { parseTab, userPageHref } from "./tabs";

describe("parseTab", () => {
  it("aceita as abas conhecidas", () => {
    expect(parseTab("grade")).toBe("grade");
    expect(parseTab("recap")).toBe("recap");
    expect(parseTab("tops")).toBe("tops");
    expect(parseTab("overview")).toBe("overview");
    expect(parseTab("caixote")).toBe("caixote");
  });

  it("valor ausente ou desconhecido vira a Visão geral", () => {
    expect(parseTab(undefined)).toBe("overview");
    expect(parseTab("xyz")).toBe("overview");
    expect(parseTab(["grade", "recap"])).toBe("grade");
  });
});

describe("userPageHref", () => {
  it("omite o que é padrão", () => {
    expect(userPageHref("rj", "overview")).toBe("/u/rj");
  });

  it("inclui aba, período e cartão quando informados", () => {
    expect(userPageHref("rj", "grade", "7day")).toBe("/u/rj?tab=grade&period=7day");
    expect(userPageHref("rj", "recap", "3month")).toBe("/u/rj?tab=recap&period=3month");
    expect(userPageHref("rj", "overview", "3month")).toBe("/u/rj?period=3month");
    expect(userPageHref("rj", "caixote", "7day", "en")).toBe("/en/u/rj?tab=caixote&period=7day");
    expect(userPageHref("rj", "tops", "1month", "pt", "artists")).toBe("/u/rj?tab=tops&period=1month&card=artists");
  });
});
