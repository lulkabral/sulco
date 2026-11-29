import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/recap/palettes";
import { drawPoster, genreStickerLayout, initialPosterTheme, POSTER_THEMES, sealIconSvg, type PosterInput } from "./poster";
import { sealStyle } from "./seals";

/** Contexto falso que registra todo texto desenhado. */
function fakeCtx() {
  const texts: string[] = [];
  const ctx = new Proxy(
    {},
    {
      get: (_t, k) => {
        if (k === "measureText") return (s: string) => ({ width: s.length * 10 });
        if (k === "fillText") return (s: string) => texts.push(s);
        return typeof k === "string" && /^[a-z]/.test(k) ? () => {} : undefined;
      },
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, texts };
}

const input = (kind: "press" | "seal"): PosterInput => ({
  kind,
  theme: POSTER_THEMES[0],
  texts: {
    kicker: "beatback 2026",
    pressing: "prensagem nº 0417",
    albumOfYear: "meu álbum do ano",
    genreSticker: "meu gênero",
    artists: "meus artistas",
    tracks: "minhas músicas",
    data: "dados: Last.fm",
    site: "sulcofm.com.br",
    number: "nº 0417",
  },
  album: "Americana",
  cover: { image: null, bg: "#2a6fb0", accent: "#e8c23a", mark: "Am", ink: "#FFF6E8" },
  genre: "rock",
  artists: ["Green Day", "The Offspring", "Five", "Jack Black", "Roxette"],
  tracks: ["Kryptonite", "The Kids", "Gangnam Style", "Keep on Movin'", "Basket Case"],
  seal: { style: sealStyle("cult"), text: { name: "cult", data: "4.312 ouvintes", catalog: "beatback 2026 · nº 01/13", aria: "" }, icon: null },
  vinyl: {} as CanvasImageSource,
  fonts: { sans: "DM Sans", mono: "DM Mono" },
});

describe("pôster", () => {
  it("as 9 cores têm texto legível (4,5:1) e destaque visível (3:1)", () => {
    expect(POSTER_THEMES).toHaveLength(9);
    for (const t of POSTER_THEMES) {
      expect(contrastRatio(t.ink, t.bg)).toBeGreaterThanOrEqual(4.5);
      // Exceção conhecida da paleta aprovada: tomate sobre creme fica em 2,9:1 (decisão do dono).
      expect(contrastRatio(t.acc, t.bg)).toBeGreaterThanOrEqual(t.id === "creme" ? 2.8 : 3);
    }
  });

  it("Prensagem começa em preto; Selo na cor do rótulo do selo", () => {
    expect(POSTER_THEMES[initialPosterTheme("press", "#FF4FA3")].id).toBe("preto");
    expect(POSTER_THEMES[initialPosterTheme("seal", "#FF4FA3")].id).toBe("rosa");
    expect(POSTER_THEMES[initialPosterTheme("seal", sealStyle("gringo").l)].id).toBe("cobalto");
  });

  it("desenha os dois pôsteres com Last.fm creditado, a prensagem e sem nenhum @", () => {
    for (const kind of ["press", "seal"] as const) {
      const { ctx, texts } = fakeCtx();
      drawPoster(ctx, input(kind));
      const all = texts.join(" ");
      expect(all).toContain("dados: Last.fm");
      expect(all).toContain("sulcofm.com.br");
      expect(all).toContain("Green Day");
      expect(all).toContain("CULT".toLowerCase());
      expect(all).toMatch(/0417/);
      expect(all).not.toContain("@");
    }
  });

  it("adapta o adesivo de gênero para nomes longos sem cortar com reticências", () => {
    const short = genreStickerLayout("pop", 20);
    const elec = genreStickerLayout("electronic", 20);
    const comp = genreStickerLayout("alternative rock", 20);
    const hyph = genreStickerLayout("singer-songwriter", 20);

    expect(short.lines).toEqual(["pop"]);
    expect(elec.lines).toEqual(["electronic"]);
    expect(elec.fontSize).toBeLessThan(short.fontSize);
    expect(comp.lines).toEqual(["alternative", "rock"]);
    expect(hyph.lines).toEqual(["singer-", "songwriter"]);

    const { ctx, texts } = fakeCtx();
    drawPoster(ctx, { ...input("press"), genre: "electronic" });
    expect(texts).toContain("electronic");
    expect(texts.some((t) => t.startsWith("ele…"))).toBe(false);
  });

  it("na Prensagem, desenha o vinil antes da capa para a capa aparecer inteira na frente", () => {
    const order: string[] = [];
    const vinylImg = { tag: "vinyl" } as unknown as CanvasImageSource;
    const coverImg = { tag: "cover" } as unknown as CanvasImageSource;
    const ctx = new Proxy(
      {},
      {
        get: (_t, k) => {
          if (k === "measureText") return (s: string) => ({ width: s.length * 10 });
          if (k === "drawImage") {
            return (img: unknown) => {
              if (img === vinylImg) order.push("vinyl");
              else if (img === coverImg) order.push("cover");
            };
          }
          return typeof k === "string" && /^[a-z]/.test(k) ? () => {} : undefined;
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;

    drawPoster(ctx, {
      ...input("press"),
      vinyl: vinylImg,
      cover: { ...input("press").cover, image: coverImg },
    });
    expect(order).toEqual(["vinyl", "cover"]);
  });

  it("o ícone do selo vira SVG avulso", () => {
    expect(sealIconSvg(sealStyle("clubber"))).toMatch(/^<svg xmlns/);
  });
});
