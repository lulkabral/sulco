import { describe, expect, it } from "vitest";
import { contrastRatio, hexToRgb, rgbToHsl } from "@/lib/recap/palettes";
import { sceneColorFrom } from "./scene-color";

describe("sceneColorFrom", () => {
  it("sem cor da capa, usa a de reserva", () => {
    expect(sceneColorFrom(null, "#B83E16").bg).toBe("#B83E16");
  });

  it("capa colorida vira fundo rico no mesmo matiz, com texto legível", () => {
    const c = sceneColorFrom({ r: 230, g: 40, b: 60 }, "#000000");
    const hsl = rgbToHsl(hexToRgb(c.bg));
    expect(hsl.h).toBeGreaterThan(340);
    expect(hsl.s).toBeGreaterThanOrEqual(0.45);
    expect(hsl.l).toBeLessThanOrEqual(0.47);
    expect(contrastRatio(c.ink, c.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("capa muito clara não vira fundo branco (o texto continua forte)", () => {
    const c = sceneColorFrom({ r: 250, g: 245, b: 235 }, "#000000");
    expect(rgbToHsl(hexToRgb(c.bg)).l).toBeLessThanOrEqual(0.47);
    expect(contrastRatio(c.ink, c.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("capa quase preta ganha um pouco de luz, e capa cinza continua neutra", () => {
    expect(rgbToHsl(hexToRgb(sceneColorFrom({ r: 5, g: 5, b: 8 }, "#000").bg)).l).toBeGreaterThanOrEqual(0.23);
    expect(rgbToHsl(hexToRgb(sceneColorFrom({ r: 120, g: 120, b: 122 }, "#000").bg)).s).toBeLessThan(0.12);
  });
});
