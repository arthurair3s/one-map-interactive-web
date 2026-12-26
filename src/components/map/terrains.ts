import type { WikiMapItem } from "@/types/wiki";

/**
 * A landmass shared by one or more islands of the API. "Island" there means a place with
 * its own page (Foosha Village), not the land it sits on (Dawn Island) — so the land has
 * no row of its own and lives here. Positions come from 3d/scripts/export.py in the docs
 * repo (docs/3d-pipeline.md).
 */
export interface Terrain {
  slug: string;
  modelPath: string;
  position: [number, number, number];
  /** Slugs of the islands standing on it. */
  places: string[];
}

export const TERRAINS: Terrain[] = [
  {
    slug: "dawn-island",
    modelPath: "/models/terrain-dawn-island.glb",
    position: [-18.6, 0, -45],
    places: ["foosha-village", "goa-kingdom", "mt-colubo"],
  },
];

/**
 * A terrain shows from the moment the journey reaches the first of its places, same rule
 * as the islands themselves (RN11). A place without a model doesn't count: it's drawn as
 * the procedural stand-in, a whole island on its own, which would clash with the terrain.
 */
export function visibleTerrains(terrains: Terrain[], islands: WikiMapItem[], activeArcOrder: number) {
  return terrains.filter((terrain) =>
    islands.some(
      (island) =>
        terrain.places.includes(island.slug) &&
        island.modelUrl !== "" &&
        island.firstAppearanceGlobalOrder <= activeArcOrder,
    ),
  );
}
