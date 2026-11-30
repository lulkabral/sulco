import { describe, expect, it } from "vitest";
import { sharpImage } from "./sharp-image";

describe("sharpImage", () => {
  it("pede 1000x1000 na Deezer", () => {
    expect(sharpImage("https://cdn-images.dzcdn.net/images/artist/62896581ffe80588d00fdf89667adb02/500x500-000000-80-0-0.jpg")).toBe(
      "https://cdn-images.dzcdn.net/images/artist/62896581ffe80588d00fdf89667adb02/1000x1000-000000-80-0-0.jpg",
    );
  });
  it("pede 600x600 no Last.fm", () => {
    expect(sharpImage("https://lastfm.freetls.fastly.net/i/u/300x300/abc.png")).toBe("https://lastfm.freetls.fastly.net/i/u/600x600/abc.png");
    expect(sharpImage("https://lastfm.freetls.fastly.net/i/u/174s/abc.jpg")).toBe("https://lastfm.freetls.fastly.net/i/u/600x600/abc.jpg");
  });
  it("não mexe em GIF nem em endereço desconhecido", () => {
    expect(sharpImage("https://lastfm.freetls.fastly.net/i/u/300x300/abc.gif")).toBe("https://lastfm.freetls.fastly.net/i/u/300x300/abc.gif");
    expect(sharpImage("data:image/png;base64,AAA")).toBe("data:image/png;base64,AAA");
  });
});
