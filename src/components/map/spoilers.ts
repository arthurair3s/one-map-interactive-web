import type { WikiMapItem } from "@/types/wiki";
import { isLandKnown, type Terrain } from "./terrains";

/** A part of the map that can be under clouds: a box with round corners. */
export interface CloudPatch {
  id: string;
  /** Center, in world units. */
  x: number;
  z: number;
  /** East-west and north-south size of what's underneath. */
  width: number;
  depth: number;
}

/** A part to cover that isn't an island or a place of the API: a corner of a land, something at sea. */
export interface HiddenPart extends CloudPatch {
  /** Absolute order of the arc that clears it. Without it, it stays covered for good. */
  until?: number;
}

/** Add an entry to hide anything else — nothing more is needed. */
export const HIDDEN_PARTS: HiddenPart[] = [];

/** Places whose clouds don't cover everything in the model. Laboon stays out in the open: the reader sees
 *  the scars from the start, and only later the mark Luffy paints on them. By slug, in world units. */
export const COVERED_PARTS: Record<string, Omit<CloudPatch, "id">> = {
  "twin-capes": { x: -2862, z: 2160, width: 105, depth: 215 },
};

/** Depth of an island, as a fraction of its width: the API only knows its overall size. */
const ISLAND_DEPTH = 0.9;

/**
 * Everything on the map always exists; what the story hasn't told yet is under clouds, and each arc
 * clears its own. This lists every patch there may be, each with whether it's covering right now —
 * the clear ones included, so they can part and close instead of popping.
 *
 * A land nobody has been to is covered whole: its shape alone may give it away. Once the journey sets
 * foot on it, only the places still unknown stay covered. They all look the same on purpose.
 */
export function cloudPatches(
  islands: WikiMapItem[],
  terrains: Terrain[],
  activeArcOrder: number,
  islandRadius: number,
  hidden: HiddenPart[] = HIDDEN_PARTS,
): (CloudPatch & { covering: boolean })[] {
  const covered = new Set(terrains.filter((terrain) => !isLandKnown(terrain, islands, activeArcOrder)).flatMap(({ places }) => places));

  return [
    ...hidden.map(({ until = Infinity, ...patch }) => ({ ...patch, covering: activeArcOrder < until })),
    ...terrains.map((terrain) => ({
      id: `land:${terrain.slug}`,
      x: terrain.position[0],
      z: terrain.position[2],
      width: terrain.width,
      depth: terrain.depth,
      covering: !isLandKnown(terrain, islands, activeArcOrder),
    })),
    ...islands.map((island) => {
      const width = 2 * islandRadius * island.scale;

      return {
        id: `island:${island.id}`,
        ...(COVERED_PARTS[island.slug] ?? {
          x: island.coordinates.x,
          z: island.coordinates.z,
          width,
          depth: width * ISLAND_DEPTH,
        }),
        // Under the clouds of its land it doesn't need its own.
        covering: island.firstAppearanceGlobalOrder > activeArcOrder && !covered.has(island.slug),
      };
    }),
  ];
}
