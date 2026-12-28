import { describe, expect, it } from "vitest";
import { hasRoom, LETTERS, letterSize, placeLabel, roundIslandSpot, splitName, textShape, toMapY, type LabelSide } from "./labelPlacement";

const shape = { width: 6, height: 1.5 };
const box: [number, number, number, number] = [-20, 30, -15, 10];
const place = (side: LabelSide, zoom = 1, shift = 0) => placeLabel({ side, shift, size: 15, box }, shape, "place", zoom);

/** Edges of a name on the plane of the screen: west, east, top and bottom. */
function edges({ x, mapY, width, depth }: ReturnType<typeof placeLabel>) {
  return [x - width / 2, x + width / 2, mapY - (depth * 0.8) / 2, mapY + (depth * 0.8) / 2];
}

describe("splitName", () => {
  it("puts the original name in parentheses on its own line", () => {
    expect(splitName("Cidade das Conchas (Shells Town)")).toEqual(["Cidade das Conchas", "(Shells Town)"]);
  });

  it("leaves any other name alone", () => {
    expect(splitName("Mt. Colubo")).toEqual(["Mt. Colubo"]);
    expect(splitName("(Birka)")).toEqual(["(Birka)"]);
  });
});

describe("textShape", () => {
  it("is as wide as its widest line, the second one drawn smaller", () => {
    const wide = textShape("Vila (Syrup Village)", (text) => text.length);

    expect(wide.lines.map(({ size }) => size)).toEqual([1, 0.72]);
    expect(wide.width).toBeCloseTo("(Syrup Village)".length * 0.72 + 0.32);
    expect(wide.height).toBeGreaterThan(textShape("Vila", (text) => text.length).height);
  });
});

describe("letterSize", () => {
  it("grows with the map in between, and stops at both ends", () => {
    const onScreen = (zoom: number) => letterSize(15, "place", zoom) * zoom;

    expect(onScreen(1.5)).toBeCloseTo(22.5);
    expect(onScreen(0.1)).toBeCloseTo(LETTERS.place.min);
    expect(onScreen(10)).toBeCloseTo(LETTERS.place.max);
  });
});

describe("placeLabel", () => {
  it("keeps the same distance to the island at any zoom, on the side it was given", () => {
    for (const zoom of [0.2, 1, 6]) {
      expect(edges(place("below", zoom))[2]).toBeCloseTo(16);
      expect(edges(place("above", zoom))[3]).toBeCloseTo(-21);
      expect(edges(place("right", zoom))[0]).toBeCloseTo(36);
      expect(edges(place("left", zoom))[1]).toBeCloseTo(-26);
    }
  });

  it("centers on the island, unless told to slide", () => {
    expect(place("below").x).toBe(5);
    expect(place("below", 1, 0.2).x).toBeCloseTo(5 + 0.2 * place("below").width);
    expect(place("right").mapY).toBeCloseTo(-2.5);
  });

  it("lies over what it names when there's no side to go to", () => {
    expect(place("on")).toMatchObject({ x: 5, mapY: -2.5 });
  });

  it("gives the z that ends up at that height on screen", () => {
    const { z, mapY } = place("below");

    expect(toMapY(0, z)).toBeCloseTo(mapY);
  });
});

describe("hasRoom", () => {
  const spot = { size: 13, from: { en: 0.8, pt: 1.4 } };

  it("depends on the language: names aren't equally long", () => {
    expect(hasRoom(spot, "en", 1, false)).toBe(true);
    expect(hasRoom(spot, "pt", 1, false)).toBe(false);
  });

  it("holds on to a name that's already showing, so it doesn't blink at the limit", () => {
    expect(hasRoom(spot, "en", 0.78, false)).toBe(false);
    expect(hasRoom(spot, "en", 0.78, true)).toBe(true);
    expect(hasRoom(spot, "en", 0.7, true)).toBe(false);
  });

  it("falls back to when it's readable, for an island nobody measured", () => {
    const round = roundIslandSpot(30);

    expect(hasRoom(round, "en", 0.2, false)).toBe(false);
    expect(hasRoom(round, "en", 1, false)).toBe(true);
  });
});
