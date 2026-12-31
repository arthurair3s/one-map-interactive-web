import { describe, expect, it } from "vitest";
import type { WikiMapItem } from "@/types/wiki";
import { TILT } from "./IsometricCamera";
import { TARAI } from "./sea/PlaceEffects";
import { cloudPatches, COVERED_PARTS, HIDDEN_PARTS, type HiddenPart } from "./spoilers";
import type { Terrain } from "./terrains";

function island(id: number, slug: string, firstAppearanceGlobalOrder: number, scale = 1): WikiMapItem {
  return {
    id,
    slug,
    name: slug,
    thumbnailUrl: "",
    modelUrl: `/models/${slug}.glb`,
    coordinates: { x: id * 100, y: 0, z: -50 },
    rotationY: 0,
    scale,
    firstAppearanceGlobalOrder,
    onRoute: true,
  };
}

const dawn: Terrain = {
  slug: "dawn-island",
  name: { en: "Dawn Island", pt: "Ilha do Amanhecer" },
  modelPath: "/models/terrain-dawn-island.glb",
  position: [10, 0, 20],
  width: 190,
  depth: 150,
  places: ["foosha-village", "goa-kingdom"],
};
const islands = [island(1, "foosha-village", 3), island(2, "goa-kingdom", 23), island(3, "baratie", 4)];

const covering = (arc: number, hidden: HiddenPart[] = []) =>
  cloudPatches(islands, [dawn], arc, 30, hidden)
    .filter((patch) => patch.covering)
    .map(({ id }) => id);

describe("cloudPatches", () => {
  it("covers a whole land nobody has been to, instead of each of its places", () => {
    expect(covering(2)).toEqual(["land:dawn-island", "island:3"]);
  });

  it("then only the places still unknown, until their own arc", () => {
    expect(covering(3)).toEqual(["island:2", "island:3"]);
    expect(covering(4)).toEqual(["island:2"]);
    expect(covering(23)).toEqual([]);
  });

  it("rise with an island in the sky, and stay down over a village on a hill", () => {
    const up = { ...island(4, "birka", 9), coordinates: { x: 0, y: 130, z: 0 } };
    const hill = { ...island(5, "mt-colubo", 9), coordinates: { x: 0, y: 25.8, z: 0 } };

    expect(cloudPatches([up, hill], [], 1, 30, []).map(({ y }) => y)).toEqual([130, 0]);
  });

  it("lists the clear ones too, so they can part and close", () => {
    const ids = (arc: number) => cloudPatches(islands, [dawn], arc, 30, []).map(({ id }) => id);

    expect(ids(1)).toEqual(ids(23));
  });

  it("covers what's marked by hand, for good or until an arc", () => {
    const part = { x: 0, z: 0, width: 40, depth: 20 };

    expect(covering(23, [{ id: "forever", ...part }])).toEqual(["forever"]);
    expect(covering(22, [{ id: "ruins", until: 23, ...part }])).toContain("ruins");
    expect(covering(23, [{ id: "ruins", until: 23, ...part }])).toEqual([]);
  });

  it("covers only a part of the places that ask for it", () => {
    const patches = cloudPatches([island(9, "twin-capes", 7, 5.8)], [], 6, 30, []);

    expect(patches).toEqual([{ id: "island:9", covering: true, ...COVERED_PARTS["twin-capes"] }]);
  });

  it("is as big as what it hides", () => {
    const patches = cloudPatches(islands, [dawn], 1, 30, []);

    expect(patches.find(({ id }) => id === "land:dawn-island")).toMatchObject({ x: 10, z: 20, width: 190, depth: 150 });
    expect(patches.find(({ id }) => id === "island:3")).toMatchObject({ x: 300, z: -50, width: 60 });
  });

  // Height of a Gate of Justice with its frame (summit-war.py).
  const GATE_HEIGHT = 188;

  it("reaches each Gate of Justice, from its feet to where its top shows", () => {
    // Same order as TARAI.gates.
    ["impel-down", "marineford", "enies-lobby"].forEach((slug, i) => {
      const [x, z] = TARAI.gates[i];
      const box = HIDDEN_PARTS.find(({ id }) => id === `gate:${slug}`) ?? COVERED_PARTS[slug];

      expect(Math.abs(x - box.x), slug).toBeLessThan(box.width / 2);
      expect(z, slug).toBeLessThan(box.z + box.depth / 2);
      expect(z - GATE_HEIGHT * TILT, slug).toBeGreaterThan(box.z - box.depth / 2);
    });
  });
});
