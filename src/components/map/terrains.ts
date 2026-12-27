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
  /** Where its name hangs from: open sea, just off the southern coast. When another island is
   *  in the way, labelLayout.ts finds it another side. */
  label: { x: number; z: number };
  /** Its own little islands lying where names go: names have to keep off those too. */
  islets?: { x: number; z: number; width: number; depth: number }[];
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
    depth: 149.2,
    label: { x: -30, z: 34 },
    islets: [{ x: 24.6, z: 19.8, width: 25.8, depth: 17.5 }],
    places: ["foosha-village", "goa-kingdom", "mt-colubo"],
  },
  {
    slug: "organ-island",
    name: { en: "Organ Islands", pt: "Ilhas Organ (Organ Islands)" },
    modelPath: "/models/terrain-organ-island.glb",
    position: [-896.4, 0, 92.8],
    width: 151.2,
    depth: 99.3,
    label: { x: -886, z: 148 },
    places: ["orange-town"],
  },
  {
    slug: "conomi-islands",
    name: { en: "Conomi Islands", pt: "Ilhas Conomi (Conomi Islands)" },
    modelPath: "/models/terrain-conomi-islands.glb",
    position: [-2027.2, 0, 114.8],
    width: 266.3,
    depth: 144.3,
    label: { x: -2027.2, z: 195 },
    places: ["cocoyasi-village", "arlong-park"],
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
