import { describe, expect, it } from "vitest";
import { oppositeTheme, parseThemeMode, resolveThemeMode } from "./theme-mode";

describe("theme-mode", () => {
  it("aceita apenas 'light' ou 'dark'", () => {
    expect(parseThemeMode("light")).toBe("light");
    expect(parseThemeMode("dark")).toBe("dark");
    expect(parseThemeMode(null)).toBeNull();
    expect(parseThemeMode(undefined)).toBeNull();
    expect(parseThemeMode("sepia")).toBeNull();
  });

  it("sem escolha salva, o padrão é o claro (mesmo com o aparelho no escuro)", () => {
    expect(resolveThemeMode(null)).toBe("light");
  });

  it("a escolha salva vale", () => {
    expect(resolveThemeMode("light")).toBe("light");
    expect(resolveThemeMode("dark")).toBe("dark");
  });

  it("alterna entre claro e escuro", () => {
    expect(oppositeTheme("light")).toBe("dark");
    expect(oppositeTheme("dark")).toBe("light");
  });
});
