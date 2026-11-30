import { describe, expect, it } from "vitest";
import {
  isAllowedDeezerLink,
  isAllowedPreviewUrl,
  isPreviewFresh,
  normalizeMatchText,
  pickDeezerPreview,
  previewExpiresAt,
} from "./deezer";

describe("preview/deezer", () => {
  it("normaliza acentos, maiúsculas e sufixos entre parênteses", () => {
    expect(normalizeMatchText("ROSALÍA")).toBe("rosalia");
    expect(normalizeMatchText("Fé (feat. Alguém)")).toBe("fe");
    expect(normalizeMatchText("Baby - Remastered 2020")).toBe("baby");
  });

  it("aceita apenas URLs HTTPS de prévia em dzcdn.net e links da Deezer", () => {
    expect(isAllowedPreviewUrl("https://cdnt-preview.dzcdn.net/api/1/1/a/b/c.mp3")).toBe(true);
    expect(isAllowedPreviewUrl("http://cdnt-preview.dzcdn.net/a.mp3")).toBe(false);
    expect(isAllowedPreviewUrl("https://evil.example/a.mp3")).toBe(false);
    expect(isAllowedDeezerLink("https://www.deezer.com/track/123")).toBe(true);
    expect(isAllowedDeezerLink("https://evil.example/track/123")).toBe(false);
  });

  it("escolhe a faixa exata mesmo com diferença de acento e maiúsculas", () => {
    const raw = {
      data: [
        {
          title: "Outro Nome",
          preview: "https://cdns-preview-a.dzcdn.net/stream/wrong.mp3",
          link: "https://www.deezer.com/track/1",
          artist: { name: "Outro Artista" },
        },
        {
          title: "Pornografia auditiva",
          preview: "https://cdns-preview-b.dzcdn.net/stream/ok.mp3",
          link: "https://www.deezer.com/track/2",
          artist: { name: "Bia Soull" },
        },
      ],
    };
    expect(pickDeezerPreview(raw, "BIA SOULL", "Pornografia Auditiva")).toEqual({
      previewUrl: "https://cdns-preview-b.dzcdn.net/stream/ok.mp3",
      link: "https://www.deezer.com/track/2",
      title: "Pornografia auditiva",
      artist: "Bia Soull",
    });
  });

  it("devolve null quando o artista não bate ou o domínio não é da Deezer", () => {
    const raw = {
      data: [
        {
          title: "Baby",
          preview: "https://cdns-preview-a.dzcdn.net/stream/jb.mp3",
          link: "https://www.deezer.com/track/3",
          artist: { name: "Justin Bieber" },
        },
        {
          title: "Baby",
          preview: "https://outro-site.com/baby.mp3",
          link: "https://www.deezer.com/track/4",
          artist: { name: "Gal Costa" },
        },
      ],
    };
    expect(pickDeezerPreview(raw, "Gal Costa", "Baby")).toBeNull();
  });

  it("lê o prazo do link assinado e diz se ainda vai tocar", () => {
    const url = "https://cdnt-preview.dzcdn.net/api/1/1/a/b/c/0/abc.mp3?hdnea=exp=1795997917~acl=/api/1/1/a/b/c/0/abc.mp3*~data=user_id=0~hmac=ff";
    expect(previewExpiresAt(url)).toBe(1795997917000);
    expect(isPreviewFresh(url, 1795997917000 - 10 * 60_000)).toBe(true);
    expect(isPreviewFresh(url, 1795997917000 - 60_000)).toBe(false);
    expect(isPreviewFresh(url, 1795997917000 + 1)).toBe(false);
    expect(previewExpiresAt("https://cdns-preview-1.dzcdn.net/stream/abc.mp3")).toBeNull();
    expect(isPreviewFresh("https://cdns-preview-1.dzcdn.net/stream/abc.mp3", Date.now())).toBe(true);
  });
});
