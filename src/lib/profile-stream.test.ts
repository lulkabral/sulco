import { describe, expect, it } from "vitest";
import { encodePart, parseParts } from "./profile-stream";

describe("parseParts", () => {
  it("lê as partes inteiras e guarda o pedaço que ainda não terminou", () => {
    const text = encodePart("profile", { a: 1 }) + encodePart("favorites", { b: [2] });
    const cut = text.length - 5;
    const first = parseParts("", text.slice(0, cut));
    expect(first.parts).toEqual([{ part: "profile", data: { a: 1 } }]);
    const second = parseParts(first.rest, text.slice(cut));
    expect(second.parts).toEqual([{ part: "favorites", data: { b: [2] } }]);
    expect(second.rest).toBe("");
  });

  it("ignora linhas vazias, quebradas ou sem nome de parte", () => {
    const { parts } = parseParts("", `\n{quebrada\n{"data":1}\n${encodePart("x", null)}`);
    expect(parts).toEqual([{ part: "x", data: null }]);
  });
});
