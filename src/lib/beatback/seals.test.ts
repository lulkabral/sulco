import { describe, expect, it } from "vitest";
import { BEATBACK_DICTS } from "@/i18n/beatback";
import { SEAL_ICONS } from "./seal-icons";
import { escapeXml, sealArcStyle, sealLabelSvg, sealNameSize, sealNumber, SEAL_STYLES, sealStyle } from "./seals";
import { splitTitleAccent } from "./title";
import { drawPressedVinyl, pickWeighted, pressRng } from "./vinyl-splatter";

const text = { name: "cult", data: "4.312 ouvintes", catalog: "beatback 2026 · nº 01/13", aria: "Selo cult: 4.312 ouvintes" };

describe("selos", () => {
  it("são 13, na ordem do plano, com ícone e texto nos três dicionários", () => {
    expect(SEAL_STYLES.map((s) => s.id)).toEqual([
      "cult", "underground", "ufanista", "gringo", "hispanico", "clubber", "oldschool",
      "antenado", "monogamico", "onivoro", "riscado", "corujao", "maratonista",
    ]);
    for (const s of SEAL_STYLES) {
      expect(SEAL_ICONS[s.icon]).toBeTypeOf("function");
      for (const d of Object.values(BEATBACK_DICTS)) {
        expect(d.seals.names[s.id]).toBeTruthy();
        expect(d.seals.lines[s.id]).toBeTruthy();
      }
    }
    expect(sealNumber("cult")).toBe(1);
    expect(sealNumber("maratonista")).toBe(13);
  });

  it("o rótulo traz catálogo, nome e dado, e escapa o texto", () => {
    const svg = sealLabelSvg(sealStyle("monogamico"), { ...text, data: `23% <b>"x" & y` }, "a:b");
    expect(svg).toContain("BEATBACK 2026 · Nº 01/13");
    expect(svg).toContain(">cult<");
    expect(svg).toContain("23% &lt;B&gt;&quot;X&quot; &amp; Y");
    expect(svg).not.toContain("<b>");
    expect(svg).toContain('id="abt"');
  });

  it("todos os 13 rótulos geram SVG com ids próprios", () => {
    for (const s of SEAL_STYLES) {
      const svg = sealLabelSvg(s, text, `x${s.id}`);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).toContain(`id="x${s.id}t"`);
    }
  });

  it("nome longo encolhe, curto fica em 21", () => {
    expect(sealNameSize("cult")).toBe(21);
    expect(sealNameSize("disco riscado")).toBeLessThan(16);
    expect(escapeXml("a&b")).toBe("a&amp;b");
  });

  it("o dado do monogâmico vem em minúsculas", () => {
    expect(BEATBACK_DICTS.pt.seals.data.monogamico("23", "Green Day")).toBe("23% green day");
  });

  it("mantém o dado do selo dentro do arco com nomes longos de artista", () => {
    const data = "98% King Gizzard & The Lizard Wizard";
    const fit = sealArcStyle(data, 7.8, 60);
    const width = data.length * fit.size * 0.6 + (data.length - 1) * fit.spacing;
    expect(width).toBeLessThanOrEqual(Math.PI * 60 - 12 + 0.001);
    expect(fit.size).toBeLessThan(7.8);
    expect(sealArcStyle("4.312 ouvintes", 7.8, 60)).toEqual({ size: 7.8, spacing: 1.4 });
    const svg = sealLabelSvg(sealStyle("monogamico"), { ...text, data }, "long");
    expect(svg).toContain(`font-size="${fit.size.toFixed(3)}"`);
    expect(svg).toContain("KING GIZZARD &amp; THE LIZARD WIZARD");
  });
});

describe("splitTitleAccent", () => {
  it("separa o ponto final, a interrogação e as reticências", () => {
    expect(splitTitleAccent("prensado.")).toEqual(["prensado", "."]);
    expect(splitTitleAccent("artista do ano?")).toEqual(["artista do ano", "?"]);
    expect(splitTitleAccent("você deu play em…")).toEqual(["você deu play em", "…"]);
    expect(splitTitleAccent("Seu 2026 está")).toEqual(["Seu 2026 está", null]);
  });
});

describe("vinil prensado", () => {
  it("o sorteio é determinístico pela semente", () => {
    const a = pressRng("luan");
    const b = pressRng("luan");
    const c = pressRng("ana");
    const sa = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(sa);
    expect(c()).not.toBe(sa[0]);
  });

  it("escolhe cores pelo peso", () => {
    const r = pressRng(7);
    const counts = { x: 0, y: 0 };
    for (let i = 0; i < 2000; i++) counts[pickWeighted(r, ["x", "y"], [9, 1]) as "x" | "y"]++;
    expect(counts.x).toBeGreaterThan(counts.y * 5);
  });

  it("desenha o mesmo disco duas vezes com a mesma receita", () => {
    const log = () => {
      const calls: string[] = [];
      const ctx = new Proxy(
        {},
        {
          get: (_t, k) =>
            k === "createConicGradient"
              ? () => ({ addColorStop: () => {} })
              : typeof k === "string" && /^[a-z]/.test(k) && !["fillStyle", "strokeStyle", "lineWidth", "globalAlpha"].includes(k)
                ? (...args: unknown[]) => calls.push(`${k}(${args.map((v) => (typeof v === "number" ? v.toFixed(3) : v)).join(",")})`)
                : undefined,
          set: (_t, k, v) => {
            calls.push(`${String(k)}=${v}`);
            return true;
          },
        },
      ) as unknown as CanvasRenderingContext2D;
      drawPressedVinyl(ctx, 100, 100, 99, { base: "#FFF6E8", colors: ["#2a6fb0", "#e8c23a"], seed: "luan", sheen: true });
      return calls;
    };
    const a = log();
    expect(a.length).toBeGreaterThan(1000);
    expect(log()).toEqual(a);
  });
});
