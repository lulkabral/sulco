import { describe, expect, it } from "vitest";
import { MAX_DISCS } from "./layout";
import {
  DEFAULT_STATE,
  discKey,
  emptyDiscs,
  fillEmpty,
  firstEmpty,
  isAllowedImageUrl,
  parseCaixote,
  serializeCaixote,
  swapDiscs,
  usedLocalIds,
  type CaixoteState,
  type StoredDisc,
  alreadyHas,
  caixoteSeed,
  arrangementFor,
  replaceVisible,
  parseImport,
  replaceWithImport,
  serializeImport,
} from "./store";

const disc = (album: string, artist = "X", url?: string): StoredDisc => ({
  album,
  artist,
  image: url ? { kind: "url", url } : null,
});
const LASTFM = "https://lastfm-img.freetls.fastly.net/i/u/300x300/abc.png";

describe("isAllowedImageUrl", () => {
  it.each([LASTFM, "https://lastfm.freetls.fastly.net/i/u/300x300/a.jpg", "https://cdn-images.dzcdn.net/images/cover/x/1000x1000.jpg"])(
    "aceita %s",
    (url) => expect(isAllowedImageUrl(url)).toBe(true),
  );
  it.each(["http://lastfm.freetls.fastly.net/a.png", "https://evil.com/a.png", "javascript:alert(1)", "data:image/png;base64,AA", "nada"])(
    "recusa %s",
    (url) => expect(isAllowedImageUrl(url)).toBe(false),
  );
});

describe("parseCaixote e serializeCaixote", () => {
  it("vazio ou quebrado volta ao padrão", () => {
    for (const raw of [null, "", "{", "[]", "42", "null"]) {
      const s = parseCaixote(raw);
      expect(s.arrangement).toBe(DEFAULT_STATE.arrangement);
      expect(s.discs).toHaveLength(MAX_DISCS);
    }
  });

  it("ida e volta guarda tudo", () => {
    const state: CaixoteState = {
      arrangement: "d25",
      format: "portrait",
      legend: "below",
      gap: "wide",
      background: { kind: "image", dim: 0.3, blur: 2 },
      backgroundImageId: "abc12345-0001",
      title: "meus discos",
      discs: emptyDiscs(),
    };
    state.discs[0] = disc("LUX", "ROSALÍA", LASTFM);
    state.discs[4] = { album: "Minha capa", artist: "", image: { kind: "local", id: "abc12345-0002" } };
    const raw = serializeCaixote(state);
    expect(JSON.parse(raw).discs).toHaveLength(5);
    expect(parseCaixote(raw)).toEqual(state);
  });

  it("campos estranhos voltam ao padrão um a um, sem perder o resto", () => {
    const s = parseCaixote(
      JSON.stringify({
        arrangement: "g99",
        format: "stories",
        legend: "top",
        gap: "huge",
        background: { kind: "palette", paletteId: "spotify" },
        title: "x".repeat(80),
        discs: [
          { album: "Bom", artist: "Y", image: { kind: "url", url: "https://evil.com/a.png" } },
          { album: "", artist: "sem nome" },
          "lixo",
          { album: "Local", image: { kind: "local", id: "../../etc" } },
        ],
      }),
    );
    expect(s.arrangement).toBe(DEFAULT_STATE.arrangement);
    expect(s.format).toBe("fit");
    expect(s.legend).toBe("side");
    expect(s.gap).toBe("thin");
    expect(s.background).toEqual(DEFAULT_STATE.background);
    expect(s.title).toHaveLength(40);
    expect(s.discs.slice(0, 4)).toEqual([{ album: "Bom", artist: "Y", image: null }, null, null, { album: "Local", artist: "", image: null }]);
  });

  it("fundo de imagem sem a imagem salva volta ao padrão", () => {
    const s = parseCaixote(JSON.stringify({ background: { kind: "image", dim: 0.5, blur: 1 } }));
    expect(s.background).toEqual(DEFAULT_STATE.background);
  });
});

describe("mexer nos discos", () => {
  it("troca de lugar e move para vazio", () => {
    const d = emptyDiscs();
    d[0] = disc("A");
    d[1] = disc("B");
    expect(swapDiscs(d, 0, 1).slice(0, 2).map((x) => x?.album)).toEqual(["B", "A"]);
    expect(swapDiscs(d, 0, 5)[5]?.album).toBe("A");
    expect(swapDiscs(d, 0, 5)[0]).toBeNull();
    expect(d[0]?.album).toBe("A");
  });

  it("acha o primeiro vazio dentro do arranjo, dando a volta", () => {
    const d = emptyDiscs();
    d[0] = disc("A");
    d[2] = disc("C");
    expect(firstEmpty(d, 3)).toBe(1);
    expect(firstEmpty(d, 3, 2)).toBe(1);
    d[1] = disc("B");
    expect(firstEmpty(d, 3)).toBe(-1);
  });

  it("preenche os vazios sem repetir disco", () => {
    const d = emptyDiscs();
    d[1] = disc("LUX", "ROSALÍA");
    const { discs, added } = fillEmpty(d, 4, [disc("lux", "rosalía"), disc("A"), disc("B"), disc("C"), disc("D")]);
    expect(added).toBe(3);
    expect(discs.slice(0, 5).map((x) => x?.album ?? null)).toEqual(["A", "LUX", "B", "C", null]);
    expect(discKey(disc("  LUX ", "ROSALÍA"))).toBe("lux|rosalía");
  });

  it("lista as imagens enviadas em uso", () => {
    const s = parseCaixote(null);
    s.discs[3] = { album: "A", artist: "", image: { kind: "local", id: "id-0000001" } };
    s.backgroundImageId = "id-0000002";
    expect([...usedLocalIds(s)].sort()).toEqual(["id-0000001", "id-0000002"]);
  });
});

describe("levar da Grade para o caixote", () => {
  const albums = [
    { name: "LUX", artist: "ROSALÍA", imageUrl: LASTFM },
    { name: "Sem capa", artist: "Y", imageUrl: null },
    { name: "Capa estranha", artist: "Z", imageUrl: "https://evil.com/a.png" },
  ];

  it("ida e volta, sem capas de fora", () => {
    const imp = parseImport(serializeImport("Últimos 30 dias", albums));
    expect(imp?.label).toBe("Últimos 30 dias");
    expect(imp?.discs).toEqual([
      { album: "LUX", artist: "ROSALÍA", image: { kind: "url", url: LASTFM } },
      { album: "Sem capa", artist: "Y", image: null },
      { album: "Capa estranha", artist: "Z", image: null },
    ]);
  });

  it("vazio ou quebrado não traz nada", () => {
    for (const raw of [null, "", "{", "[]", JSON.stringify({ discs: [] }), JSON.stringify({ discs: ["x"] })]) {
      expect(parseImport(raw)).toBeNull();
    }
  });

  it("escolhe a menor grade em que cabem", () => {
    expect([1, 9, 10, 16, 17, 25, 26, 49, 50, 100, 200].map(arrangementFor)).toEqual([
      "g3", "g3", "g4", "g4", "g5", "g5", "g7", "g7", "g10", "g10", "g10",
    ]);
  });

  it("troca os discos e o arranjo, sem mexer no resto", () => {
    const s = parseCaixote(null);
    s.discs[40] = disc("velho");
    s.title = "meu título";
    const imp = parseImport(serializeImport("x", Array.from({ length: 12 }, (_, i) => ({ name: `A${i}`, artist: "B", imageUrl: null }))))!;
    const next = replaceWithImport(s, imp);
    expect(next.arrangement).toBe("g4");
    expect(next.title).toBe("meu título");
    expect(next.discs).toHaveLength(MAX_DISCS);
    expect(next.discs.filter(Boolean)).toHaveLength(12);
    expect(next.discs[40]).toBeNull();
  });
});

describe("aba Caixote do perfil", () => {
  const top = Array.from({ length: 25 }, (_, i) => disc(`T${i}`, "Top"));

  it("troca pelo top no arranjo de agora", () => {
    const s = parseCaixote(null);
    s.discs[0] = disc("velho");
    s.discs[50] = disc("guardado");
    const next = replaceVisible(s, top);
    expect(next.arrangement).toBe("g4");
    expect(next.discs.filter(Boolean)).toHaveLength(16);
    expect(next.discs[0]?.album).toBe("T0");
    expect(next.discs[50]).toBeNull();
  });

  it("não pergunta de novo se o top já está lá, em qualquer ordem", () => {
    const s = replaceVisible(parseCaixote(null), top);
    expect(alreadyHas(s, top)).toBe(true);
    s.discs = swapDiscs(s.discs, 0, 15);
    expect(alreadyHas(s, top)).toBe(true);
    s.discs[3] = disc("outro");
    expect(alreadyHas(s, top)).toBe(false);
  });
});

it("monta o top do período para a aba Caixote", () => {
  const seed = caixoteSeed("LuauLP", "1month", "Últimos 30 dias", [
    { name: "LUX", artist: "ROSALÍA", imageUrl: LASTFM },
    { name: "", artist: "sem nome", imageUrl: null },
  ]);
  expect(seed.key).toBe("luaulp|1month");
  expect(seed.discs).toEqual([{ album: "LUX", artist: "ROSALÍA", image: { kind: "url", url: LASTFM } }]);
});
