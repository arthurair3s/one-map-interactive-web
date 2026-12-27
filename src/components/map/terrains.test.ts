import { describe, expect, it } from "vitest";
import type { WikiMapItem } from "@/types/wiki";
import { drawnTerrains, isLandKnown, type Terrain } from "./terrains";

const terrain: Terrain = {
  slug: "dawn-island",
  name: { en: "Dawn Island", pt: "Ilha do Amanhecer" },
  modelPath: "/models/terrain-dawn-island.glb",
  position: [0, 0, 0],
  width: 100,
  depth: 80,
  label: { x: 0, z: 0 },
  places: ["foosha-village", "goa-kingdom"],
};

function island(slug: string, firstAppearanceGlobalOrder: number, modelUrl = `/models/${slug}.glb`): WikiMapItem {
  return {
    id: 1,
    slug,
    name: slug,
    thumbnailUrl: "",
    modelUrl,
    coordinates: { x: 0, y: 0, z: 0 },
    rotationY: 0,
    scale: 1,
    firstAppearanceGlobalOrder,
  };
}

describe("drawnTerrains", () => {
  it("draws a land from the first arc on, whether or not the story has been there", () => {
    expect(drawnTerrains([terrain], [island("foosha-village", 99)])).toEqual([terrain]);
  });

  it("leaves out a land whose places have no model yet, or aren't on the map", () => {
    expect(drawnTerrains([terrain], [island("foosha-village", 1, "")])).toEqual([]);
    expect(drawnTerrains([terrain], [island("shells-town", 1)])).toEqual([]);
  });
});

describe("isLandKnown", () => {
  const islands = [island("foosha-village", 3), island("goa-kingdom", 9), island("shells-town", 1)];

  it("becomes known with the first of its places", () => {
    expect(isLandKnown(terrain, islands, 2)).toBe(false);
    expect(isLandKnown(terrain, islands, 3)).toBe(true);
    expect(isLandKnown(terrain, islands, 9)).toBe(true);
  });
});
