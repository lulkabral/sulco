import { describe, expect, it } from "vitest";
import { stageDockVisible, stagePeekVisible } from "./stage-dock";

describe("stageDockVisible", () => {
  const vh = 740;

  it("fica escondida enquanto os botões normais ainda não passaram", () => {
    expect(stageDockVisible(980, 2200, vh)).toBe(false); // botões abaixo da tela
    expect(stageDockVisible(400, 1800, vh)).toBe(false); // botões no meio da tela
  });

  it("aparece quando os botões subiram e o palco ainda ocupa boa parte da tela", () => {
    expect(stageDockVisible(-40, 900, vh)).toBe(true);
    // Recap em 360 × 740: o fim do palco já aparece, mas os ajustes ainda tomam a tela.
    expect(stageDockVisible(-120, 600, vh)).toBe(true);
    // Botões ainda na tela, mas debaixo da mini prévia do topo.
    expect(stageDockVisible(40, 1100, vh)).toBe(true);
  });

  it("some quando as listas depois do palco passam a ocupar quase metade da tela", () => {
    expect(stageDockVisible(-400, 400, vh)).toBe(false);
    expect(stageDockVisible(-900, -10, vh)).toBe(false);
  });
});

describe("stagePeekVisible", () => {
  const vh = 740;

  it("fica escondida enquanto a imagem grande ainda aparece", () => {
    expect(stagePeekVisible(900, 2000, vh)).toBe(false);
    expect(stagePeekVisible(400, 1500, vh)).toBe(false);
  });

  it("aparece quando a imagem saiu por cima e a pessoa está nos ajustes", () => {
    expect(stagePeekVisible(100, 1200, vh)).toBe(true);
    expect(stagePeekVisible(-300, 600, vh)).toBe(true);
  });

  it("some junto com a barra do rodapé quando as listas sobem", () => {
    expect(stagePeekVisible(-600, 400, vh)).toBe(false);
  });
});
