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
  /** East-west and north-south size, in world units. */
  width: number;
  depth: number;
  /** Slugs of the islands standing on it. */
  places: string[];
}

export const TERRAINS: Terrain[] = [
  {
    slug: "dawn-island",
    name: { en: "Dawn Island", pt: "Ilha do Amanhecer (Dawn Island)" },
    modelPath: "/models/terrain-dawn-island.glb",
    position: [5594, 0, -2184.9],
    width: 379,
    depth: 298.3,
    places: ["foosha-village", "goa-kingdom", "mt-colubo"],
  },
  {
    slug: "organ-island",
    name: { en: "Organ Islands", pt: "Ilhas Organ (Organ Islands)" },
    modelPath: "/models/terrain-organ-island.glb",
    position: [2827.1, 0, -1792.7],
    width: 302.4,
    depth: 198.6,
    places: ["orange-town"],
  },
  {
    slug: "conomi-islands",
    name: { en: "Conomi Islands", pt: "Ilhas Conomi (Conomi Islands)" },
    modelPath: "/models/terrain-conomi-islands.glb",
    position: [-373.6, 0, -1709.9],
    width: 532.6,
    depth: 288.6,
    places: ["cocoyasi-village", "arlong-park"],
  },
  {
    slug: "alabasta",
    name: { en: "Alabasta", pt: "Alabasta" },
    modelPath: "/models/terrain-alabasta.glb",
    position: [819.6, 0, 1958.6],
    width: 746.8,
    depth: 589,
    places: ["nanohana", "yuba", "rainbase", "alubarna"],
  },
  {
    slug: "skypiea",
    name: { en: "Skypiea", pt: "Skypiea" },
    modelPath: "/models/terrain-skypiea.glb",
    position: [2174.6, 220, 2080.3],
    width: 472.9,
    depth: 388.1,
    places: ["upper-yard", "shandora", "angel-island"],
  },
];

/**
 * The lands to draw: all of them, from the first arc on — what the reader doesn't know yet lies under
 * clouds (spoilers.ts), it isn't missing. The exception is a land none of whose places has a model:
 * those are drawn as the procedural stand-in, a whole island each, which would clash with it.
 */
export function drawnTerrains(terrains: Terrain[], islands: WikiMapItem[]) {
  return terrains.filter((terrain) =>
    islands.some((island) => terrain.places.includes(island.slug) && island.modelUrl !== ""),
  );
}

/** Whether the journey has been to a land: to any of its places (RN11). Until then, it has no name. */
export function isLandKnown(terrain: Terrain, islands: WikiMapItem[], activeArcOrder: number) {
  return islands.some(
    (island) => terrain.places.includes(island.slug) && island.firstAppearanceGlobalOrder <= activeArcOrder,
  );
}
