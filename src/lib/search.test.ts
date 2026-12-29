import { describe, expect, it } from "vitest";
import { findByName, matches } from "./search";

describe("matches", () => {
  it("doesn't mind accents, capitals or spaces around", () => {
    expect(matches(" gemeos ", "Cabos Gêmeos (Twin Capes)")).toBe(true);
    expect(matches("GÊMEOS", "Cabos Gemeos")).toBe(true);
    expect(matches("zoro", "Cabos Gêmeos")).toBe(false);
  });

  it("looks in every text it's given, and nothing typed matches all", () => {
    expect(matches("caçador", "Roronoa Zoro", "Caçador de Piratas")).toBe(true);
    expect(matches("", "Roronoa Zoro")).toBe(true);
  });
});

describe("findByName", () => {
  const places = ["Monte Colubo", "Vila Cocoyasi (Cocoyasi Village)", "Cozia", "Baratie"].map((name) => ({ name }));
  const names = (query: string) => findByName(places, query).map(({ name }) => name);

  it("puts first what starts with it, then a word that does, then the rest", () => {
    expect(names("co")).toEqual(["Cozia", "Monte Colubo", "Vila Cocoyasi (Cocoyasi Village)"]);
    expect(names("ti")).toEqual(["Baratie"]);
  });

  it("lists everything, in alphabetical order, when nothing was typed", () => {
    expect(names("")).toEqual(["Baratie", "Cozia", "Monte Colubo", "Vila Cocoyasi (Cocoyasi Village)"]);
  });
});
