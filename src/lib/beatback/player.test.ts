import { describe, expect, it } from "vitest";
import { barFill, nextMove, pressingNumber, progressGroups, trackNumber } from "./player";
import { STORY_ROUTE, transitionFor } from "./story-route";
import { isLightSceneBg, logoColorsFor, SCENE_THEMES, type SceneTheme } from "./story-themes";

describe("progressGroups", () => {
  it("agrupa o roteiro por lado e deixa a faixa escondida de fora", () => {
    const groups = progressGroups(STORY_ROUTE);
    expect(groups.map((g) => g.side)).toEqual(["opening", "sideA", "break", "sideB", "backCover"]);
    expect(groups.map((g) => g.indexes.length)).toEqual([2, 6, 1, 7, 1]);
    expect(groups.flatMap((g) => g.indexes)).not.toContain(STORY_ROUTE.length - 1);
  });

  it("junta os lados de novo quando uma cena é pulada", () => {
    const steps = STORY_ROUTE.filter((s) => s.id !== "virar");
    expect(progressGroups(steps).map((g) => g.side)).toEqual(["opening", "sideA", "sideB", "backCover"]);
  });
});

describe("trackNumber", () => {
  it("conta a posição na história, sem número na faixa escondida", () => {
    expect(trackNumber(STORY_ROUTE, 0)).toBe(1);
    expect(trackNumber(STORY_ROUTE, 4)).toBe(5);
    expect(trackNumber(STORY_ROUTE, 16)).toBe(17);
    expect(trackNumber(STORY_ROUTE, 17)).toBeNull();
  });

  it("renumera quando uma cena é pulada", () => {
    const steps = STORY_ROUTE.filter((s) => s.id !== "loop");
    expect(trackNumber(steps, steps.findIndex((s) => s.id === "passaporte"))).toBe(5);
  });
});

describe("barFill", () => {
  const dur = [1000, 2000] as const;
  it("cheia antes, vazia depois", () => {
    expect(barFill(0, 1, 0, 0, dur)).toBe(1);
    expect(barFill(2, 1, 0, 0, dur)).toBe(0);
    expect(barFill(1, 1, -1, 0, dur)).toBe(0);
  });
  it("enche por tempo e limita a 1", () => {
    expect(barFill(1, 1, 0, 500, dur)).toBe(0.25);
    expect(barFill(1, 1, 1, 1000, dur)).toBe(0.75);
    expect(barFill(1, 1, 1, 9000, dur)).toBe(1);
  });
  it("tempo que espera o toque não enche, a não ser que seja o último", () => {
    expect(barFill(0, 0, 0, 5000, [null, 1000])).toBe(0);
    expect(barFill(0, 0, 1, 0, [1000, null])).toBe(1);
  });
});

describe("nextMove", () => {
  it("avança tempo, cena ou para no fim", () => {
    expect(nextMove(0, 0, [1, 2], 3)).toBe("beat");
    expect(nextMove(0, 1, [1, 2], 3)).toBe("scene");
    expect(nextMove(2, 1, [1, 2], 3)).toBe("none");
  });
});

describe("pressingNumber", () => {
  it("é estável, tem 4 dígitos e ignora caixa e espaços", () => {
    const n = pressingNumber("luan");
    expect(n).toMatch(/^\d{4}$/);
    expect(n).not.toBe("0000");
    expect(pressingNumber(" LUAN ")).toBe(n);
  });
  it("não contém o username e muda entre usernames", () => {
    const all = new Set(["ana", "bia", "caio", "duda", "edu", "fê"].map(pressingNumber));
    expect(all.size).toBeGreaterThan(4);
  });
});

describe("temas", () => {
  it("logo com tinta escura só nos fundos claros", () => {
    expect(isLightSceneBg(SCENE_THEMES.amb)).toBe(true);
    expect(isLightSceneBg(SCENE_THEMES.creme)).toBe(true);
    expect(isLightSceneBg(SCENE_THEMES.cob)).toBe(false);
    expect(isLightSceneBg(SCENE_THEMES.track)).toBe(false);
    expect(logoColorsFor(SCENE_THEMES.turq).disc).toBe("#0D0D12");
    expect(logoColorsFor(SCENE_THEMES.preto).disc).toBe("#FFB21E");
  });
  it("o preto amarronzado antigo não aparece nos temas novos", () => {
    expect(JSON.stringify(SCENE_THEMES)).not.toMatch(/14110E/i);
  });
  it("toda cena do roteiro tem um tema que existe", () => {
    for (const s of STORY_ROUTE) expect(SCENE_THEMES[s.theme]).toBeDefined();
  });
});

describe("transitionFor", () => {
  it("usa a saída da cena quando a próxima é a vizinha do roteiro", () => {
    expect(transitionFor("primeira", "total", false).kind).toBe("match");
    expect(transitionFor("passaporte", "generos", false).kind).toBe("voo");
    expect(transitionFor("top", "musica", false)).toEqual({ kind: "push", share: "k1" });
    expect(transitionFor("fim", "escondida", false).kind).toBe("disc");
  });
  it("cena pulada ou salto caem em rótulo no prato", () => {
    expect(transitionFor("passaporte", "cult", false).kind).toBe("label");
    expect(transitionFor("fim", "agulha", false).kind).toBe("label");
  });
  it("voltar desliza", () => {
    expect(transitionFor("total", "primeira", true)).toEqual({ kind: "push", dir: -1 });
  });
  it("o entra no rótulo aparece só nos lugares do plano (mais o furo da contracapa)", () => {
    const disc = STORY_ROUTE.filter((s) => "out" in s && s.out.kind === "disc").map((s) => s.id);
    expect(disc).toEqual(["agulha", "cult", "virar", "artista", "cores", "fim"]);
  });
});

import { contrastRatio } from "@/lib/recap/palettes";
describe("contraste dos temas das cenas", () => {
  it("texto sobre o fundo passa de 4,5:1 em todas as cenas", () => {
    for (const [id, t] of Object.entries(SCENE_THEMES) as [string, SceneTheme][]) {
      const bg = t.flat ?? t.bg;
      expect(contrastRatio(t.ink, bg), id).toBeGreaterThanOrEqual(4.5);
    }
  });
});
