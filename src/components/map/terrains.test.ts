import { describe, expect, it } from "vitest";
import type { WikiMapItem } from "@/types/wiki";
import { visibleTerrains, type Terrain } from "./terrains";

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

describe("visibleTerrains", () => {
  it("stays hidden until the first of its places is reached", () => {
    const islands = [island("foosha-village", 3), island("goa-kingdom", 9)];

    expect(visibleTerrains([terrain], islands, 2)).toEqual([]);
    expect(visibleTerrains([terrain], islands, 3)).toEqual([terrain]);
    expect(visibleTerrains([terrain], islands, 9)).toEqual([terrain]);
  });

  it("ignores islands that don't stand on it", () => {
    expect(visibleTerrains([terrain], [island("shells-town", 1)], 5)).toEqual([]);
  });

  it("stays hidden while its places have no model yet", () => {
    expect(visibleTerrains([terrain], [island("foosha-village", 1, "")], 5)).toEqual([]);
  });
});
