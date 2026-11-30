import { describe, expect, it } from "vitest";
import { stageDockVisible } from "./stage-dock";

describe("stageDockVisible", () => {
  const vh = 740;

  it("fica escondida enquanto os botões normais ainda não passaram", () => {
    expect(stageDockVisible(980, 2200, vh)).toBe(false); // botões abaixo da tela
    expect(stageDockVisible(102, 916, vh)).toBe(false); // botões na tela
  });

  it("aparece quando os botões subiram e o palco ainda ocupa boa parte da tela", () => {
    expect(stageDockVisible(-40, 900, vh)).toBe(true);
    // Recap em 360 × 740: o fim do palco já aparece, mas os ajustes ainda tomam a tela.
    expect(stageDockVisible(-120, 600, vh)).toBe(true);
  });

  it("some quando as listas depois do palco passam a ocupar quase metade da tela", () => {
    expect(stageDockVisible(-400, 400, vh)).toBe(false);
    expect(stageDockVisible(-900, -10, vh)).toBe(false);
  });
});
