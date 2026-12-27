import type { Locale } from "@/i18n/config";
import type { WikiMapItem } from "@/types/wiki";

/**
 * A landmass shared by one or more islands of the API. "Island" there means a place with
 * its own page (Foosha Village), not the land it sits on (Dawn Island) — so the land has
 * no row of its own and lives here. Positions come from 3d/scripts/export.py in the docs
 * repo (docs/3d-pipeline.md).
 */
export interface Terrain {
  slug: string;
  /** The original goes in parentheses when the translation isn't the well-known name. */
  name: Record<Locale, string>;
  modelPath: string;
  position: [number, number, number];
  /** East-west size, in world units. */
  width: number;
  /** Where its name hangs from: open sea, just off the southern coast. */
  label: { x: number; z: number };
  /** Slugs of the islands standing on it. */
  places: string[];
}

export const TERRAINS: Terrain[] = [
  {
    slug: "dawn-island",
    name: { en: "Dawn Island", pt: "Ilha do Amanhecer (Dawn Island)" },
    modelPath: "/models/terrain-dawn-island.glb",
    position: [-18.6, 0, -45],
    width: 189.5,
    label: { x: -46, z: 8 },
    places: ["foosha-village", "goa-kingdom", "mt-colubo"],
  },
  {
    slug: "organ-island",
    name: { en: "Organ Islands", pt: "Ilhas Organ (Organ Islands)" },
    modelPath: "/models/terrain-organ-island.glb",
    position: [-896.4, 0, 92.8],
    width: 151.2,
    // East of centre: further west, zoomed out, it would cover the Island of Rare Animals.
    label: { x: -805, z: 148 },
    places: ["orange-town"],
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
