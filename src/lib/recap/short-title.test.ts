import { describe, expect, it } from "vitest";
import { shortTitle } from "./short-title";

describe("shortTitle", () => {
  it("tira edições do fim", () => {
    expect(shortTitle("Countdown To Extinction (Expanded Edition)")).toBe("Countdown To Extinction");
    expect(shortTitle("Rust In Peace (Edição Especial Deluxe Remasterizada com Faixas Bônus)")).toBe("Rust In Peace");
    expect(shortTitle("Abbey Road [Remastered]")).toBe("Abbey Road");
    expect(shortTitle("Lemonade (Deluxe) (Super Deluxe Edition)")).toBe("Lemonade");
  });

  it("tira participações", () => {
    expect(shortTitle("Gimme Dat (feat. Wizkid)")).toBe("Gimme Dat");
    expect(shortTitle("Like a Virgin (with Someone)")).toBe("Like a Virgin");
  });

  it("tira o remaster depois do traço", () => {
    expect(shortTitle("Skin O' My Teeth - 2004 Remaster")).toBe("Skin O' My Teeth");
  });

  it("mantém o que faz parte do nome", () => {
    expect(shortTitle("Closer - Nine Inch Noize Version")).toBe("Closer - Nine Inch Noize Version");
    expect(shortTitle("(What's the Story) Morning Glory?")).toBe("(What's the Story) Morning Glory?");
    expect(shortTitle("Ö")).toBe("Ö");
    expect(shortTitle("Love (Is Here)")).toBe("Love (Is Here)");
  });

  it("nunca devolve vazio", () => {
    expect(shortTitle("(Deluxe Edition)")).toBe("(Deluxe Edition)");
  });
});
