import { describe, expect, it } from "vitest";
import { albumKey, openingTrack, pickVariety, shuffled, soundtrackFor, type SoundtrackInput } from "./soundtrack";
import { STORY_ROUTE } from "./story-route";

const t = (title: string, artist: string) => ({ title, artist });

/** Gerador previsível para os testes (sempre a mesma sequência). */
function seeded(seed = 7) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

const allIds = STORY_ROUTE.map((s) => s.id);

const input: SoundtrackInput = {
  firstPlay: t("Strategy", "TWICE"),
  loop: t("Basket Case", "Green Day"),
  top1: t("Kryptonite", "3 Doors Down"),
  artistTrack: t("American Idiot", "Green Day"),
  albumTrack: t("Toxic", "Britney Spears"),
  hidden: t("Feel Good Inc.", "Gorillaz"),
  variety: [t("A", "a"), t("B", "b"), t("C", "c"), t("D", "d"), t("E", "e"), t("F", "f")],
};

describe("albumKey", () => {
  it("ignora edição, remaster e deluxe", () => {
    expect(albumKey("Emotion (Deluxe)")).toBe("emotion");
    expect(albumKey("Nimrod [Remastered 2017]")).toBe("nimrod");
    expect(albumKey("Abbey Road - 2019 Remaster")).toBe("abbey road");
    expect(albumKey("  Índia ")).toBe("índia");
  });
});

describe("shuffled", () => {
  it("não muda a lista original e mantém os mesmos itens", () => {
    const list = [1, 2, 3, 4, 5];
    const out = shuffled(list, seeded());
    expect(list).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(list);
  });
});

describe("pickVariety", () => {
  const pool = [
    t("Kryptonite", "3 Doors Down"),
    t("Basket Case", "Green Day"),
    t("Holiday", "Green Day"),
    t("Toxic", "Britney Spears"),
    t("Lucky", "Britney Spears"),
    t("Hey Ya!", "OutKast"),
    t("Creep", "Radiohead"),
  ];

  it("tira as músicas com capítulo próprio e o artista do palpite", () => {
    const out = pickVariety(pool, { exclude: [pool[0], null], avoidArtists: ["Green Day"], count: 10, rand: seeded() });
    expect(out.some((x) => x.title === "Kryptonite")).toBe(false);
    expect(out.some((x) => x.artist === "Green Day")).toBe(false);
  });

  it("evita, enquanto der, os artistas que já têm capítulo", () => {
    const out = pickVariety(pool, { exclude: [pool[3]], avoidArtists: [], count: 4, rand: seeded() });
    expect(out.some((x) => x.artist === "Britney Spears")).toBe(false);
  });

  it("prefere um artista por música e só repete quando falta", () => {
    const three = pickVariety(pool, { exclude: [], avoidArtists: [], count: 3, rand: seeded() });
    expect(new Set(three.map((x) => x.artist)).size).toBe(3);
    const all = pickVariety(pool, { exclude: [], avoidArtists: [], count: 7, rand: seeded() });
    expect(all).toHaveLength(7);
  });

  it("muda com o sorteio (cada visita, uma trilha)", () => {
    const a = pickVariety(pool, { exclude: [], avoidArtists: [], count: 4, rand: seeded(1) });
    const b = pickVariety(pool, { exclude: [], avoidArtists: [], count: 4, rand: seeded(99) });
    expect(a.map((x) => x.title)).not.toEqual(b.map((x) => x.title));
  });
});

describe("soundtrackFor", () => {
  it("segue as regras do dono: abertura, nº 1, artista, álbum e escondida", () => {
    const m = soundtrackFor(allIds, input);
    expect(m.agulha).toEqual(input.firstPlay);
    expect(m.primeira).toEqual(input.firstPlay);
    expect(m.total).toEqual(input.firstPlay);
    expect(m.loop).toEqual(input.loop);
    expect(m.top).toEqual(input.top1);
    expect(m.musica).toEqual(input.top1);
    expect(m.artista).toEqual(input.artistTrack);
    expect(m.escalacao).toEqual(input.artistTrack);
    expect(m.estante).toEqual(input.albumTrack);
    expect(m.cores).toEqual(input.albumTrack);
    expect(m.escondida).toEqual(input.hidden);
  });

  it("as cenas livres usam variadas diferentes, e o palpite não entrega o artista", () => {
    const m = soundtrackFor(allIds, input);
    const free = [m.pilha, m.generos, m.palpite, m.fim].map((x) => x?.title);
    expect(new Set(free).size).toBe(4);
    expect(free.every((x) => input.variety.some((v) => v.title === x))).toBe(true);
    expect(m.cult).toEqual(m.generos);
    expect(m.virar).toEqual(m.generos);
  });

  it("troca de música poucas vezes (uma por capítulo)", () => {
    const m = soundtrackFor(allIds, input);
    const seq = allIds.map((id) => m[id]?.title);
    const changes = seq.filter((x, i) => i > 0 && x !== seq[i - 1]).length;
    expect(changes).toBeLessThanOrEqual(9);
  });

  it("sem loop, o passaporte segue a música da pilha; sem primeiro play nem álbum, usa variadas", () => {
    const ids = allIds.filter((id) => id !== "loop" && id !== "primeira");
    const m = soundtrackFor(ids, { ...input, firstPlay: null, loop: null, albumTrack: null });
    expect(m.agulha).toEqual(openingTrack({ ...input, firstPlay: null }));
    expect(m.passaporte).toEqual(m.pilha);
    expect(m.pilha).not.toEqual(m.agulha);
    expect(m.estante && input.variety.some((v) => v.title === m.estante!.title)).toBe(true);
  });
});
