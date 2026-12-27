import { describe, expect, it } from "vitest";
import type { LabelSpot } from "./labelPlacement";
import data from "./labelSpots.json";
import { TERRAINS } from "./terrains";

const SPOTS = data as unknown as Record<string, LabelSpot>;

/** Written by 3d/pipeline.py names, which also checks it against the real shape of every island. */
describe("labelSpots.json", () => {
  it("has every land and every place on one", () => {
    for (const { slug, places } of TERRAINS) expect(Object.keys(SPOTS)).toEqual(expect.arrayContaining([slug, ...places]));
  });

  it("says from which zoom each name fits, in both languages", () => {
    for (const [slug, { from, size }] of Object.entries(SPOTS)) {
      expect(size, slug).toBeGreaterThan(0);
      for (const locale of ["en", "pt"]) expect(from[locale], `${slug} ${locale}`).toBeGreaterThan(0);
    }
  });
});
