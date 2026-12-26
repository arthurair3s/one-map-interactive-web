import { describe, expect, it } from "vitest";
import type { WikiMapItem } from "@/types/wiki";
import { fogAreas, type FogArea } from "./fogAreas";

function island(id: number, firstAppearanceGlobalOrder: number, scale = 1): WikiMapItem {
  return {
    id,
    slug: `island-${id}`,
    name: `Island ${id}`,
    thumbnailUrl: "",
    modelUrl: "",
    coordinates: { x: id * 100, y: 12, z: -50 },
    rotationY: 0,
    scale,
    firstAppearanceGlobalOrder,
  };
}

const up = (areas: ReturnType<typeof fogAreas>) => areas.filter((area) => area.up).map((area) => area.id);

describe("fogAreas", () => {
  it("covers only the islands the reader hasn't reached yet", () => {
    const islands = [island(1, 1), island(2, 23)];

    expect(up(fogAreas(islands, 1, 30, []))).toEqual(["island:2"]);
    expect(up(fogAreas(islands, 23, 30, []))).toEqual([]);
  });

  it("keeps a cleared area in the list, so it can fade out", () => {
    expect(fogAreas([island(1, 1)], 5, 30, [])).toHaveLength(1);
  });

  it("keeps hand-hidden areas up at every point of the story", () => {
    const hidden: FogArea = { id: "unknown", x: 0, z: 0, radiusX: 40, radiusZ: 20 };

    expect(up(fogAreas([], 1, 30, [hidden]))).toEqual(["unknown"]);
    expect(up(fogAreas([], 9999, 30, [hidden]))).toEqual(["unknown"]);
  });

  it("reaches past the island's edge, at its own height, and never shrinks to a dot", () => {
    const [big, tiny] = fogAreas([island(1, 5), island(2, 5, 0.1)], 1, 30, []);

    expect(big.radiusX).toBeGreaterThan(30);
    expect(big.y).toBe(12);
    expect(tiny.radiusX).toBeGreaterThanOrEqual(15);
  });
});
