import { describe, expect, it } from "vitest";
import {
  normalizeAlbumSearch,
  artistAlbumMatch,
  compactAlbumKey,
  countChartItems,
  normalizeAlbumCover,
  normalizeAlbumTrackCount,
  normalizeArtistStats,
  normalizeArtistUserInfo,
  normalizeTrackUserInfo,
  normalizeAlbumUserInfo,
  normalizeTrackCover,
  normalizeChartTracks,
  normalizeTrackDuration,
  normalizeTrackAlbum,
  normalizeArtistTags,
  normalizeChart,
  sumChartPlays,
  normalizeScrobblePage,
  normalizeRecentTracks,
  normalizeRecentTotal,
  getLastfmErrorNumber,
  normalizeTop,
  normalizeUserInfo,
  pickImage,
  toArray,
  normalizeTagInfo,
  normalizeArtistTopCover,
} from "./normalize";
import type { TopAlbum, TopTrack } from "./types";

// Respostas reais do Last.fm (username trocado por "exemplo"), salvas em arquivo.
import userInfoRaw from "./__fixtures__/user-getinfo.json";
import topArtistsRaw from "./__fixtures__/user-gettopartists.json";
import topAlbumsRaw from "./__fixtures__/user-gettopalbums.json";
import topTracksRaw from "./__fixtures__/user-gettoptracks.json";
import topAlbumsEdgeRaw from "./__fixtures__/user-gettopalbums-edge.json";
import topAlbumsEmptyRaw from "./__fixtures__/user-gettopalbums-empty.json";
import notFoundRaw from "./__fixtures__/error-user-not-found.json";
import albumSearchRaw from "./__fixtures__/album-search.json";
import recentTotalRaw from "./__fixtures__/user-getrecenttracks-total.json";
import artistTagsRaw from "./__fixtures__/artist-gettoptags.json";
import scrobblePageRaw from "./__fixtures__/user-getrecenttracks-page.json";
import weeklyArtistsRaw from "./__fixtures__/user-getweeklyartistchart.json";
import weeklyAlbumsRaw from "./__fixtures__/user-getweeklyalbumchart.json";
import weeklyTracksRaw from "./__fixtures__/user-getweeklytrackchart.json";
import albumInfoRaw from "./__fixtures__/album-getinfo.json";

describe("normalizeUserInfo", () => {
  const user = normalizeUserInfo(userInfoRaw);

  it("converte os campos e transforma texto em número", () => {
    expect(user).toEqual({
      username: "exemplo",
      name: "Pessoa Exemplo",
      url: "https://www.last.fm/user/exemplo",
      avatarUrl:
        "https://lastfm-img.freetls.fastly.net/i/u/300x300/00000000000000000000000000000000.png",
      playcount: 69921,
      registeredAt: 1551562000,
    });
  });

  it("não deixa passar campos crus como #text ou @attr", () => {
    expect(JSON.stringify(user)).not.toMatch(/#text|@attr/);
  });

  it("usa null quando não há nome real nem avatar", () => {
    const u = normalizeUserInfo({ user: { name: "x1", realname: "", image: [{ "#text": "" }] } });
    expect(u.name).toBeNull();
    expect(u.avatarUrl).toBeNull();
    expect(u.url).toBe("https://www.last.fm/user/x1");
  });
});

describe("normalizeTop: artistas", () => {
  const { total, items } = normalizeTop("artists", topArtistsRaw);

  it("devolve lista com rank, nome, plays e url", () => {
    expect(items).toHaveLength(3);
    expect(items[0]).toEqual({
      rank: 1,
      name: "Milo j",
      playcount: 258,
      url: "https://www.last.fm/music/Milo+j",
    });
    expect(total).toBeGreaterThan(0);
  });

  it("não inclui imagem de artista (a API só devolve o placeholder)", () => {
    expect(items[0]).not.toHaveProperty("imageUrl");
  });
});

describe("normalizeTop: álbuns", () => {
  const { total, items } = normalizeTop("albums", topAlbumsRaw);
  const first = items[0] as TopAlbum;

  it("pega nome do artista dentro do objeto e a maior capa", () => {
    expect(items).toHaveLength(5);
    expect(total).toBe(45);
    expect(first).toEqual({
      rank: 1,
      name: "La Vida Era Más Corta",
      artist: "Milo j",
      playcount: 258,
      url: "https://www.last.fm/music/Milo+j/La+Vida+Era+M%C3%A1s+Corta",
      imageUrl:
        "https://lastfm-img.freetls.fastly.net/i/u/300x300/0fab8e18c03e112b925e378fbe8029cd.jpg",
    });
  });

  it("mantém a ordem do rank", () => {
    expect(items.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it("aceita item único como objeto e capa vazia vira null", () => {
    const edge = normalizeTop("albums", topAlbumsEdgeRaw);
    expect(edge.items).toHaveLength(1);
    expect((edge.items[0] as TopAlbum).imageUrl).toBeNull();
  });

  it("período sem scrobbles devolve lista vazia", () => {
    expect(normalizeTop("albums", topAlbumsEmptyRaw)).toEqual({ total: 0, items: [] });
  });
});

describe("normalizeTop: músicas", () => {
  it("pega nome da música e do artista", () => {
    const { items } = normalizeTop("tracks", topTracksRaw);
    const first = items[0] as TopTrack;
    expect(first.name).toBe("Bajo De La Piel");
    expect(first.artist).toBe("Milo j");
    expect(first.playcount).toBe(25);
    expect(first).not.toHaveProperty("imageUrl");
  });
});

describe("normalizeTop: resposta estranha", () => {
  it("não quebra com resposta vazia ou fora do formato", () => {
    expect(normalizeTop("albums", {})).toEqual({ total: 0, items: [] });
    expect(normalizeTop("tracks", null)).toEqual({ total: 0, items: [] });
    expect(normalizeTop("artists", { topartists: { artist: "x" } })).toEqual({
      total: 0,
      items: [],
    });
  });
});

describe("pickImage", () => {
  it("devolve a última (maior) imagem preenchida", () => {
    expect(pickImage([{ "#text": "a.jpg" }, { "#text": "b.jpg" }, { "#text": "" }])).toBe("b.jpg");
  });

  it("trata o placeholder de estrela como sem imagem", () => {
    expect(
      pickImage([
        { "#text": "https://lastfm-img.freetls.fastly.net/i/u/300x300/2a96cbd8b46e442fc41c2b86b821562f.png" },
      ]),
    ).toBeNull();
  });

  it("aceita lista vazia ou ausente", () => {
    expect(pickImage([])).toBeNull();
    expect(pickImage(undefined)).toBeNull();
  });
});

describe("toArray", () => {
  it("embrulha objeto único e ignora vazio", () => {
    expect(toArray({ a: 1 })).toEqual([{ a: 1 }]);
    expect(toArray([1, 2])).toEqual([1, 2]);
    expect(toArray(undefined)).toEqual([]);
    expect(toArray("")).toEqual([]);
  });
});

describe("getLastfmErrorNumber", () => {
  it("lê o número do erro", () => {
    expect(getLastfmErrorNumber(notFoundRaw)).toBe(6);
    expect(getLastfmErrorNumber({ error: "29", message: "x" })).toBe(29);
  });

  it("devolve null quando não é erro", () => {
    expect(getLastfmErrorNumber(userInfoRaw)).toBeNull();
    expect(getLastfmErrorNumber(null)).toBeNull();
  });
});

describe("normalizeRecentTotal", () => {
  it("lê o total do intervalo (vem como texto)", () => {
    expect(normalizeRecentTotal(recentTotalRaw)).toBe(108);
  });

  it("resposta estranha vira 0", () => {
    expect(normalizeRecentTotal({})).toBe(0);
    expect(normalizeRecentTotal(null)).toBe(0);
    expect(normalizeRecentTotal({ recenttracks: { "@attr": { total: "abc" } } })).toBe(0);
  });
});

describe("normalizeArtistTags", () => {
  it("lê nome e força das tags, na ordem do Last.fm", () => {
    const out = normalizeArtistTags(artistTagsRaw, "green day");
    expect(out.artist).toBe("Green Day");
    expect(out.tags[0]).toEqual({ name: "punk rock", count: 100 });
    expect(out.tags[1]).toEqual({ name: "rock", count: 64 });
  });

  it("aceita tag única como objeto e ignora tag sem nome", () => {
    const raw = { toptags: { tag: { name: " pop ", count: "100" } } };
    expect(normalizeArtistTags(raw, "X")).toEqual({ artist: "X", tags: [{ name: "pop", count: 100 }] });
    const empty = { toptags: { tag: [{ name: "", count: 5 }] } };
    expect(normalizeArtistTags(empty, "X").tags).toEqual([]);
  });

  it("resposta estranha vira lista vazia", () => {
    expect(normalizeArtistTags({}, "X")).toEqual({ artist: "X", tags: [] });
  });
});

describe("normalizeScrobblePage", () => {
  const page = normalizeScrobblePage(scrobblePageRaw);

  it("lê a paginação (números chegam como texto)", () => {
    expect(page).toMatchObject({ page: 1, totalPages: 86, total: 257 });
  });

  it("descarta a faixa tocando agora (sem data)", () => {
    expect(page.tracks).toHaveLength(4);
    expect(page.tracks.every((t) => t.playedAt > 0)).toBe(true);
  });

  it("normaliza cada scrobble", () => {
    expect(page.tracks[0]).toEqual({
      artist: "The Offspring",
      album: "Americana",
      name: "Staring at the Sun",
      url: expect.stringContaining("last.fm/music/The+Offspring"),
      imageUrl: expect.stringContaining("/300x300/"),
      playedAt: 1793118557,
    });
  });

  it("faixa sem álbum fica com album vazio e sem capa", () => {
    expect(page.tracks[3]).toMatchObject({ album: "", imageUrl: null });
  });

  it("resposta estranha vira página vazia", () => {
    expect(normalizeScrobblePage({})).toEqual({ page: 1, totalPages: 0, total: 0, tracks: [] });
  });
});

describe("normalizeRecentTracks", () => {
  const tracks = normalizeRecentTracks(scrobblePageRaw, 10);

  it("guarda a faixa tocando agora no topo, sem data", () => {
    expect(tracks).toHaveLength(5);
    expect(tracks[0]).toMatchObject({ nowPlaying: true, playedAt: null });
    expect(tracks.slice(1).every((t) => !t.nowPlaying && (t.playedAt ?? 0) > 0)).toBe(true);
  });

  it("normaliza cada faixa como os scrobbles", () => {
    expect(tracks[1]).toEqual({
      artist: "The Offspring",
      album: "Americana",
      name: "Staring at the Sun",
      url: expect.stringContaining("last.fm/music/The+Offspring"),
      imageUrl: expect.stringContaining("/300x300/"),
      playedAt: 1793118557,
      nowPlaying: false,
    });
  });

  it("corta no limite (o Last.fm manda uma a mais quando há uma tocando agora)", () => {
    expect(normalizeRecentTracks(scrobblePageRaw, 3)).toHaveLength(3);
  });

  it("resposta estranha vira lista vazia", () => {
    expect(normalizeRecentTracks({}, 10)).toEqual([]);
  });
});

describe("normalizeChart", () => {
  it("artistas do gráfico: mesmo formato dos tops", () => {
    const items = normalizeChart("artists", weeklyArtistsRaw, 50);
    expect(items[0]).toEqual({ rank: 1, name: "Five", playcount: 31, url: "https://www.last.fm/music/Five" });
  });

  it("álbuns vêm com o artista do álbum e sem capa", () => {
    const [first] = normalizeChart("albums", weeklyAlbumsRaw, 50) as TopAlbum[];
    expect(first).toMatchObject({ rank: 1, artist: "Various Artists", playcount: 25, imageUrl: null });
  });

  it("músicas: a imagem é a estrela genérica, então fica sem imagem", () => {
    const [first] = normalizeChart("tracks", weeklyTracksRaw, 50) as TopTrack[];
    expect(first).toMatchObject({ rank: 1, name: "Got the Feelin' - Radio Edit", artist: "Five", playcount: 7 });
  });

  it("respeita o limite e aceita gráfico vazio", () => {
    expect(normalizeChart("artists", weeklyArtistsRaw, 2)).toHaveLength(2);
    expect(normalizeChart("albums", { weeklyalbumchart: { album: [] } }, 50)).toEqual([]);
  });
});

describe("normalizeAlbumCover", () => {
  it("pega a maior capa", () => {
    expect(normalizeAlbumCover(albumInfoRaw)).toContain("/300x300/");
  });

  it("sem capa ou resposta estranha: null", () => {
    expect(normalizeAlbumCover({ album: { image: [{ "#text": "" }] } })).toBeNull();
    expect(normalizeAlbumCover({})).toBeNull();
  });
});

describe("normalizeTrackCover", () => {
  it("pega a capa do álbum da música", () => {
    const raw = {
      track: {
        name: "Pop",
        album: {
          title: "Kiss All the Time. Disco, Occasionally.",
          image: [
            { "#text": "https://lastfm-img.freetls.fastly.net/i/u/64s/c2bd.png", size: "medium" },
            { "#text": "https://lastfm-img.freetls.fastly.net/i/u/300x300/c2bd.png", size: "extralarge" },
          ],
        },
      },
    };
    expect(normalizeTrackCover(raw)).toBe("https://lastfm-img.freetls.fastly.net/i/u/300x300/c2bd.png");
  });

  it("música sem álbum ou erro: null", () => {
    expect(normalizeTrackCover({ track: { name: "x" } })).toBeNull();
    expect(normalizeTrackCover({ error: 6, message: "Track not found" })).toBeNull();
  });
});

describe("normalizeTrackAlbum", () => {
  it("pega título e artista do álbum", () => {
    expect(normalizeTrackAlbum({ track: { album: { title: "Currents", artist: "Tame Impala" } } })).toEqual({
      title: "Currents",
      artist: "Tame Impala",
    });
  });

  it("sem álbum: null", () => {
    expect(normalizeTrackAlbum({ track: { name: "x" } })).toBeNull();
  });
});

describe("normalizeTrackDuration", () => {
  it("converte ms em segundos", () => {
    expect(normalizeTrackDuration({ track: { duration: "216000" } })).toBe(216);
  });

  it("0, ausente ou erro: null", () => {
    expect(normalizeTrackDuration({ track: { duration: "0" } })).toBeNull();
    expect(normalizeTrackDuration({ error: 6 })).toBeNull();
  });
});

describe("normalizeChartTracks", () => {
  it("pega nome e artista, na ordem, e pula itens quebrados", () => {
    const raw = {
      tracks: {
        track: [
          { name: "Nicole Kidman", artist: { name: "ADÉLA" } },
          { name: "", artist: { name: "X" } },
          { name: "the cure", artist: { name: "Olivia Rodrigo" } },
        ],
      },
    };
    expect(normalizeChartTracks(raw)).toEqual([
      { name: "Nicole Kidman", artist: "ADÉLA" },
      { name: "the cure", artist: "Olivia Rodrigo" },
    ]);
    expect(normalizeChartTracks({})).toEqual([]);
  });
});

describe("sumChartPlays", () => {
  it("soma a lista inteira, sem o corte", () => {
    // O exemplo salvo tem os 3 primeiros artistas de outubro de rj.
    const all = normalizeChart("artists", weeklyArtistsRaw, 50).reduce((s, a) => s + a.playcount, 0);
    expect(sumChartPlays("artists", weeklyArtistsRaw)).toBe(all);
    expect(sumChartPlays("artists", {})).toBe(0);
  });
});

describe("normalizeTagInfo", () => {
  it("tag com descrição", () => {
    const raw = { tag: { name: "plugg", reach: 788, wiki: { summary: 'Plugg is a subgenre of trap. <a href="x">Read more on Last.fm</a>.' } } };
    expect(normalizeTagInfo(raw)).toEqual({ reach: 788, hasWiki: true });
  });
  it("tag sem descrição (só o link)", () => {
    const raw = { tag: { name: "martin", reach: "309", wiki: { summary: ' <a href="https://www.last.fm/tag/martin">Read more on Last.fm</a>.' } } };
    expect(normalizeTagInfo(raw)).toEqual({ reach: 309, hasWiki: false });
  });
  it("resposta estranha vira zero e sem descrição", () => {
    expect(normalizeTagInfo(null)).toEqual({ reach: 0, hasWiki: false });
  });
});

describe("normalizeArtistTopCover", () => {
  const img = (url: string) => [{ "#text": url, size: "extralarge" }];
  it("pula álbum sem capa e a estrela", () => {
    const raw = {
      topalbums: {
        album: [
          { name: "A", image: img("") },
          { name: "B", image: img("https://x/i/u/300x300/2a96cbd8b46e442fc41c2b86b821562f.png") },
          { name: "C", image: img("https://x/i/u/300x300/c.png") },
        ],
      },
    };
    expect(normalizeArtistTopCover(raw)).toBe("https://x/i/u/300x300/c.png");
  });
  it("sem nenhuma capa: null", () => {
    expect(normalizeArtistTopCover({ topalbums: { album: [] } })).toBeNull();
    expect(normalizeArtistTopCover(null)).toBeNull();
  });
});

describe("normalizeAlbumTrackCount", () => {
  it("conta a lista de faixas e trata faixa única como objeto", () => {
    expect(
      normalizeAlbumTrackCount({ album: { tracks: { track: [{ name: "A" }, { name: "B" }, { name: "C" }] } } }),
    ).toBe(3);
    expect(normalizeAlbumTrackCount({ album: { tracks: { track: { name: "Única" } } } })).toBe(1);
  });

  it("sem faixas ou resposta vazia: null", () => {
    expect(normalizeAlbumTrackCount({ album: { tracks: { track: [] } } })).toBeNull();
    expect(normalizeAlbumTrackCount({})).toBeNull();
    expect(normalizeAlbumTrackCount(null)).toBeNull();
  });
});

describe("normalizeArtistUserInfo", () => {
  it("lê os plays da pessoa, o alcance, as tags e os parecidos", () => {
    const raw = {
      artist: {
        name: "Ayra Starr",
        stats: { listeners: "403899", playcount: "8320175", userplaycount: "182" },
        tags: { tag: [{ name: "rnb" }, { name: "afrobeats" }] },
        similar: { artist: [{ name: "Tems" }, { name: "" }] },
      },
    };
    expect(normalizeArtistUserInfo(raw)).toEqual({
      name: "Ayra Starr",
      userPlays: 182,
      listeners: 403899,
      globalPlays: 8320175,
      tags: ["rnb", "afrobeats"],
      similar: ["Tems"],
    });
  });
  it("sem userplaycount, plays da pessoa ficam null", () => {
    expect(normalizeArtistUserInfo({ artist: { name: "X", stats: {} } }).userPlays).toBeNull();
  });
});

describe("normalizeAlbumUserInfo", () => {
  it("lê plays, faixas com duração e capa", () => {
    const raw = {
      album: {
        name: "Raven",
        artist: "Kelela",
        userplaycount: 84,
        listeners: "283261",
        playcount: "14364466",
        image: [{ "#text": "https://x/300x300/a.jpg" }],
        tags: { tag: [{ name: "ambient" }] },
        tracks: { track: [{ name: "Washed Away", duration: 216 }, { name: "Contact", duration: null }] },
      },
    };
    expect(normalizeAlbumUserInfo(raw)).toEqual({
      name: "Raven",
      artist: "Kelela",
      imageUrl: "https://x/300x300/a.jpg",
      userPlays: 84,
      listeners: 283261,
      globalPlays: 14364466,
      tags: ["ambient"],
      tracks: [
        { name: "Washed Away", durationSec: 216 },
        { name: "Contact", durationSec: null },
      ],
    });
  });
  it("disco de uma faixa só vem como objeto", () => {
    expect(normalizeAlbumUserInfo({ album: { tracks: { track: { name: "Rush", duration: 185 } } } }).tracks).toEqual([
      { name: "Rush", durationSec: 185 },
    ]);
  });
});

describe("normalizeTrackUserInfo", () => {
  it("lê os plays da pessoa, o alcance e as tags", () => {
    const raw = {
      track: {
        name: "Rush",
        artist: { name: "Ayra Starr" },
        listeners: "203600",
        playcount: "1943396",
        userplaycount: "47",
        toptags: { tag: [{ name: "afrobeats" }] },
      },
    };
    expect(normalizeTrackUserInfo(raw)).toEqual({
      name: "Rush",
      artist: "Ayra Starr",
      userPlays: 47,
      listeners: 203600,
      globalPlays: 1943396,
      tags: ["afrobeats"],
    });
  });
});

describe("normalizeArtistStats", () => {
  it("extrai listeners e playcount numéricos mesmo vindos como texto", () => {
    const raw = { artist: { name: "ROSALÍA", stats: { listeners: "1963711", playcount: "204000000" } } };
    expect(normalizeArtistStats(raw)).toEqual({ listeners: 1963711, playcount: 204000000, country: null });
  });

  it("lê o país na primeira frase da biografia", () => {
    const raw = {
      artist: {
        name: "ROSALÍA",
        stats: { listeners: "1963711", playcount: "204000000" },
        bio: { summary: 'Rosalia Vila Tobella, known as ROSALÍA is a Spanish singer. <a href="https://www.last.fm/music/ROSAL%C3%8DA">Read more on Last.fm</a>' },
      },
    };
    expect(normalizeArtistStats(raw).country).toBe("ES");
  });

  it("zera para null quando ausente ou zero", () => {
    expect(normalizeArtistStats({ artist: { stats: { listeners: "0", playcount: "" } } })).toEqual({
      listeners: null,
      playcount: null,
      country: null,
    });
    expect(normalizeArtistStats(null)).toEqual({ listeners: null, playcount: null, country: null });
  });
});

describe("countChartItems", () => {
  it("conta todos os itens do gráfico antes do corte", () => {
    const full = normalizeChart("artists", weeklyArtistsRaw, 50).length;
    expect(countChartItems("artists", weeklyArtistsRaw)).toBe(full);
    expect(countChartItems("artists", {})).toBe(0);
  });
});


describe("normalizeAlbumSearch", () => {
  const raw = (albums: Array<{ name: string; artist: string; img?: string }>) => ({
    results: {
      albummatches: {
        album: albums.map((a) => ({
          name: a.name,
          artist: a.artist,
          image: [{ "#text": a.img ?? "", size: "extralarge" }],
        })),
      },
    },
  });

  it("escreve normal o nome com letras alternadas (lOsT wEeKeNd, Phoebe Bridgers, 09/12/2026)", () => {
    const img = "https://lastfm.freetls.fastly.net/i/u/300x300/abc.png";
    const result = normalizeAlbumSearch(raw([{ name: "lOsT wEeKeNd", artist: "Phoebe Bridgers", img }]), 12);
    expect(result[0].album).toBe("Lost Weekend");
  });

  it("limpa a busca real de 'lux rosalia' (30 resultados, testado em 07/12/2026)", () => {
    const result = normalizeAlbumSearch(albumSearchRaw, 12);
    expect(result.map((r) => `${r.album} | ${r.artist}`)).toEqual([
      "LUX | ROSALÍA",
      "LUX (Complete Works) | ROSALÍA",
    ]);
    expect(result[0].imageUrl).toMatch(/^https:\/\/lastfm(-img)?\.freetls\.fastly\.net\//);
  });

  it("junta o mesmo disco com o artista escrito de outro jeito", () => {
    const result = normalizeAlbumSearch(
      raw([
        { name: "Submarine", artist: "The Marías", img: "a.png" },
        { name: "Submarine", artist: "The Marias", img: "b.png" },
        { name: "Submarine", artist: "Alex Turner", img: "c.png" },
      ]),
      12,
    );
    expect(result.map((r) => r.artist)).toEqual(["The Marías", "Alex Turner"]);
  });

  it("junta grafias que só mudam no espaço e fica com a que tem capa (busca real, 08/12/2026)", () => {
    const result = normalizeAlbumSearch(
      raw([
        { name: "Computaria", artist: "RVS Prod" },
        { name: "Computaria SoundSystem", artist: "Marcelinho MeteBala" },
        { name: "Computaria Sound System", artist: "Marcelinho MeteBala", img: "c.jpg" },
      ]),
      12,
    );
    expect(result.map((r) => `${r.album} | ${r.artist} | ${r.imageUrl}`)).toEqual([
      "Computaria Sound System | Marcelinho MeteBala | c.jpg",
      "Computaria | RVS Prod | null",
    ]);
  });

  it("mantém duplas quando não há o disco de um deles sozinho", () => {
    const result = normalizeAlbumSearch(raw([{ name: "Bookends", artist: "Simon & Garfunkel", img: "a.png" }]), 12);
    expect(result).toHaveLength(1);
  });

  it("põe os discos sem capa no fim e respeita o limite", () => {
    const result = normalizeAlbumSearch(
      raw([
        { name: "A", artist: "X" },
        { name: "B", artist: "Y", img: "b.png" },
        { name: "C", artist: "Z", img: "c.png" },
      ]),
      2,
    );
    expect(result.map((r) => r.album)).toEqual(["B", "C"]);
    expect(normalizeAlbumSearch(raw([{ name: "A", artist: "X" }]), 5)[0].imageUrl).toBeNull();
  });

  it("aguenta resposta vazia ou estranha", () => {
    expect(normalizeAlbumSearch({}, 12)).toEqual([]);
    expect(normalizeAlbumSearch({ results: { albummatches: { album: { name: "Só", artist: "Um" } } } }, 12)).toEqual([
      { album: "Só", artist: "Um", imageUrl: null },
    ]);
  });
});

describe("compactAlbumKey e artistAlbumMatch", () => {
  it("ignora espaço, pontuação, acento e maiúsculas", () => {
    expect(compactAlbumKey("Computaria SoundSystem")).toBe(compactAlbumKey("Computaria Sound System"));
    expect(compactAlbumKey("Él - Mal Querer!")).toBe("elmalquerer");
    expect(compactAlbumKey("Butterfly")).not.toBe(compactAlbumKey("Butterflies"));
  });

  const top = (albums: Array<{ name: string; img?: string }>) => ({
    topalbums: { album: albums.map((a) => ({ name: a.name, image: [{ "#text": a.img ?? "", size: "extralarge" }] })) },
  });

  it("acha a grafia com capa entre os álbuns do artista", () => {
    const raw = top([
      { name: "MeteBala Collection!", img: "m.jpg" },
      { name: "Computaria SoundSystem" },
      { name: "Computaria Sound System", img: "c.jpg" },
    ]);
    expect(artistAlbumMatch(raw, "Computaria SoundSystem")).toEqual({ album: "Computaria Sound System", imageUrl: "c.jpg" });
  });

  it("sem o disco com capa, null", () => {
    expect(artistAlbumMatch(top([{ name: "Computaria SoundSystem" }, { name: "Outro", img: "o.jpg" }]), "Computaria Sound System")).toBeNull();
    expect(artistAlbumMatch({}, "x")).toBeNull();
  });
});
