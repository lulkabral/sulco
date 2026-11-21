import { describe, expect, it } from "vitest";
import type { TrackPreview } from "@/lib/preview/deezer";
import { previewForSlide } from "./usePreviewAudio";

const p = (id: number): TrackPreview => ({
  previewUrl: `https://cdnt-preview.dzcdn.net/api/1/1/t${id}.mp3`,
  link: `https://www.deezer.com/track/${id}`,
  title: `Track ${id}`,
  artist: `Artist ${id}`,
});

describe("previewForSlide", () => {
  it("devolve null sem prévias", () => {
    expect(previewForSlide([], 0)).toBeNull();
  });

  it("mantém a única prévia em todos os capítulos", () => {
    const one = [p(1)];
    expect(previewForSlide(one, 0)?.title).toBe("Track 1");
    expect(previewForSlide(one, 7)?.title).toBe("Track 1");
  });

  it("distribui até 3 prévias pelo arco de 8 cenas sem cortes bruscos entre cenas vizinhas", () => {
    const three = [p(1), p(2), p(3)];
    expect(previewForSlide(three, 0)?.title).toBe("Track 1");
    expect(previewForSlide(three, 1)?.title).toBe("Track 1");
    expect(previewForSlide(three, 2)?.title).toBe("Track 2");
    expect(previewForSlide(three, 4)?.title).toBe("Track 2");
    expect(previewForSlide(three, 5)?.title).toBe("Track 3");
    expect(previewForSlide(three, 7)?.title).toBe("Track 3");
  });

  it("com 2 prévias, volta para a faixa #1 no clímax final", () => {
    const two = [p(1), p(2)];
    expect(previewForSlide(two, 0)?.title).toBe("Track 1");
    expect(previewForSlide(two, 3)?.title).toBe("Track 2");
    expect(previewForSlide(two, 5)?.title).toBe("Track 1");
  });
});
