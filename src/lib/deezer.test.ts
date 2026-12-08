import { describe, expect, it } from "vitest";
import {
  DEEZER_EMPTY_IMAGE_HASH,
  isAllowedDeezerImageUrl,
  isExactArtistMatch,
  normalizeMatchText,
  normalizeDeezerTracks,
  pickDeezerAlbumCover,
  pickDeezerAlbumId,
  pickDeezerArtistPicture,
  pickDeezerArtist,
  deezerImageHash,
  albumIdWithImage,
  albumMainArtistId,
  pickDeezerTrackCover,
  simplifySearchTitle,
  stripEditionSuffix,
} from "./deezer";

describe("deezer images", () => {
  const validCover = "https://cdn-images.dzcdn.net/images/cover/07ecc6f1b09e9b7b972ec598aabb9762/500x500-000000-80-0-0.jpg";
  const validArtist = "https://cdn-images.dzcdn.net/images/artist/fbd45c09a10daa3d94efaae309f92af5/500x500-000000-80-0-0.jpg";

  it("aceita apenas URLs HTTPS válidas de capa ou artista em *.dzcdn.net e rejeita placeholders", () => {
    expect(isAllowedDeezerImageUrl(validCover)).toBe(true);
    expect(isAllowedDeezerImageUrl(validArtist)).toBe(true);
    expect(isAllowedDeezerImageUrl("http://cdn-images.dzcdn.net/images/cover/07ecc6f1b09e9b7b972ec598aabb9762/500x500.jpg")).toBe(false);
    expect(isAllowedDeezerImageUrl("https://evil.example/images/cover/07ecc6f1b09e9b7b972ec598aabb9762/500x500.jpg")).toBe(false);
    expect(isAllowedDeezerImageUrl("https://cdn-images.dzcdn.net/images/artist//500x500-000000-80-0-0.jpg")).toBe(false);
    expect(
      isAllowedDeezerImageUrl(`https://cdn-images.dzcdn.net/images/artist/${DEEZER_EMPTY_IMAGE_HASH}/500x500-000000-80-0-0.jpg`),
    ).toBe(false);
    expect(isAllowedDeezerImageUrl("https://api.deezer.com/artist/123/image")).toBe(false);
  });

  it("normaliza acentos e sufixos sem zerar títulos entre parênteses", () => {
    expect(normalizeMatchText("ROSALÍA")).toBe("rosalia");
    expect(stripEditionSuffix("Brat (Deluxe Edition)")).toBe("Brat");
    expect(stripEditionSuffix("(What's the Story) Morning Glory?")).toBe("Morning Glory?");
    expect(stripEditionSuffix("(Deluxe)")).toBe("(Deluxe)");
    expect(simplifySearchTitle("I Dream Of Jeannie – With The Light Brown Hair")).toBe("I Dream Of Jeannie");
    expect(simplifySearchTitle("Stateside + Zara Larsson")).toBe("Stateside");
    expect(simplifySearchTitle("Strategy feat. Megan Thee Stallion")).toBe("Strategy");
  });

  it("compara artistas com rigor sem confundir homônimos parciais", () => {
    expect(isExactArtistMatch("ROSALÍA", "Rosalia")).toBe(true);
    expect(isExactArtistMatch("Måneskin", "Maneskin")).toBe(true);
    expect(isExactArtistMatch("Florence + The Machine", "Florence and the Machine")).toBe(true);
    expect(isExactArtistMatch("Matthevas", "Matthew Halsall")).toBe(false);
    expect(isExactArtistMatch("Milo", "Milo Jax")).toBe(false);
    expect(isExactArtistMatch("Charli xcx", "Charli XCX & Leo Birenberg")).toBe(false);
  });

  it("escolhe a capa do álbum quando artista e título batem", () => {
    const raw = {
      data: [
        {
          title: "Outro Álbum",
          record_type: "album",
          cover_big: "https://cdn-images.dzcdn.net/images/cover/11111111111111111111111111111111/500x500-000000-80-0-0.jpg",
          artist: { name: "Outro Artista" },
        },
        {
          title: "Warchild II",
          record_type: "album",
          cover_big: validCover,
          artist: { name: "Matthevas" },
        },
      ],
    };
    expect(pickDeezerAlbumCover(raw, "Matthevas", "Warchild II")).toBe(validCover);
    expect(pickDeezerAlbumCover(raw, "Matthevas", "Álbum Inexistente")).toBeNull();
  });

  it("desempata homônimos pelo maior número de fãs e ignora resultados com hash vazio", () => {
    const raw = {
      data: [
        {
          name: "Rosalía",
          nb_fan: 271,
          nb_album: 11,
          picture_big: `https://cdn-images.dzcdn.net/images/artist/${DEEZER_EMPTY_IMAGE_HASH}/500x500-000000-80-0-0.jpg`,
        },
        {
          name: "Rosalía",
          nb_fan: 35,
          nb_album: 3,
          picture_big: "https://cdn-images.dzcdn.net/images/artist/cda6212bf9dbd43fa00009b2c3f94087/500x500-000000-80-0-0.jpg",
        },
        {
          name: "ROSALÍA",
          nb_fan: 1072726,
          nb_album: 37,
          picture_big: validArtist,
        },
      ],
    };
    expect(pickDeezerArtistPicture(raw, "ROSALÍA")).toBe(validArtist);
    expect(pickDeezerArtistPicture(raw, "Artista Desconhecido")).toBeNull();
  });

  it("escolhe a capa da faixa quando artista e música batem", () => {
    const raw = {
      data: [
        {
          title: "Jogada Falsa",
          title_short: "Jogada Falsa",
          artist: { name: "Matthevas" },
          album: { cover_big: validCover },
        },
      ],
    };
    expect(pickDeezerTrackCover(raw, "Matthevas", "Jogada Falsa")).toBe(validCover);
    expect(pickDeezerTrackCover(raw, "Outro", "Jogada Falsa")).toBeNull();
  });
});

describe("pickDeezerAlbumId", () => {
  const raw = {
    data: [
      { id: 1, title: "Starrgirl (Sped Up)", record_type: "single", artist: { name: "Ayra Starr" } },
      { id: 1048286672, title: "Starrgirl", record_type: "album", artist: { name: "Ayra Starr" } },
      { id: 3, title: "Starrgirl", record_type: "album", artist: { name: "Outra Pessoa" } },
    ],
  };
  it("escolhe o álbum do artista certo, com o título mais parecido", () => {
    expect(pickDeezerAlbumId(raw, "Ayra Starr", "STARRGIRL")).toBe(1048286672);
  });
  it("sem correspondência, null", () => {
    expect(pickDeezerAlbumId(raw, "Ayra Starr", "Outro Disco")).toBeNull();
  });
});

describe("normalizeDeezerTracks", () => {
  it("lê título e duração, na ordem", () => {
    expect(normalizeDeezerTracks({ data: [{ title: "Dangerous", duration: 126 }, { title: "", duration: 1 }, { title: "Amazing", duration: 0 }] })).toEqual([
      { name: "Dangerous", durationSec: 126 },
      { name: "Amazing", durationSec: null },
    ]);
  });

  describe("foto que é capa de disco de outra pessoa", () => {
    const hash = "de69daad4c6c7c64be85837fdc5fb189";
    const picture = `https://cdn-images.dzcdn.net/images/artist/${hash}/500x500-000000-80-0-0.jpg`;

    it("lê o código da imagem nos endereços de foto e de capa", () => {
      expect(deezerImageHash(picture)).toBe(hash);
      expect(deezerImageHash(`https://cdn-images.dzcdn.net/images/cover/${hash.toUpperCase()}/250x250-000000-80-0-0.jpg`)).toBe(hash);
      expect(deezerImageHash("https://exemplo.com/foto.jpg")).toBeNull();
    });

    it("devolve o id do artista escolhido", () => {
      const raw = { data: [{ id: 129163892, name: "Katy da Voz e as abusadas", nb_fan: 2041, picture_big: picture }] };
      expect(pickDeezerArtist(raw, "Katy da Voz e as abusadas")).toEqual({ id: 129163892, url: picture });
    });

    it("acha o disco com a mesma imagem (pelo md5_image ou pela capa)", () => {
      const albums = {
        data: [
          { id: 1, md5_image: "3ee987f00b39ebd1bce9fe992adcd99e" },
          { id: 1148298301, cover_big: `https://cdn-images.dzcdn.net/images/cover/${hash}/500x500-000000-80-0-0.jpg` },
        ],
      };
      expect(albumIdWithImage(albums, hash)).toBe(1148298301);
      expect(albumIdWithImage({ data: [{ id: 2, md5_image: hash }] }, hash)).toBe(2);
      expect(albumIdWithImage(albums, "0".repeat(32))).toBeNull();
      expect(albumIdWithImage(null, hash)).toBeNull();
    });

    it("lê o artista principal do disco", () => {
      expect(albumMainArtistId({ artist: { id: 1180968, name: "Lexa" } })).toBe(1180968);
      expect(albumMainArtistId({})).toBeNull();
    });
  });
});
