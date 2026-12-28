import { describe, expect, it } from "vitest";
import { accentsIn } from "./accents";

const marksOf = (text: string) => accentsIn(text).map(({ index, letter }) => `${letter}${index}`);

describe("accentsIn", () => {
  it("finds every accented letter, where it is in the name", () => {
    expect(marksOf("Cabos Gêmeos")).toEqual(["e7"]);
    expect(marksOf("Coração")).toEqual(["c4", "a5"]);
  });

  it("works the same for a name already written with loose marks", () => {
    expect(accentsIn("É".normalize("NFC"))).toHaveLength(1);
    expect(marksOf("Ilha dos Animais Raros")).toEqual([]);
  });

  it("leaves the i alone: its dot is there already", () => {
    expect(marksOf("Baía Vírus")).toEqual([]);
  });
});
