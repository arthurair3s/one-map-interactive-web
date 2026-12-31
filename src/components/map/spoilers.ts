import type { WikiMapItem } from "@/types/wiki";
import { skyHeight } from "./labelPlacement";
import { isLandKnown, type Terrain } from "./terrains";

/** A part of the map that can be under clouds: a box with round corners. */
export interface CloudPatch {
  id: string;
  /** Center, in world units. */
  x: number;
  z: number;
  /** How high it is, for an island in the sky. */
  y?: number;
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
export const HIDDEN_PARTS: HiddenPart[] = [
  // The Gate of Justice of Impel Down stands far north of the prison, too far for one box to hide both well.
  // It clears with its island, on arc 21.
  { id: "gate:impel-down", x: 6780, z: 3095, width: 395, depth: 550, until: 21 },
];

/** Places whose clouds don't follow the size of the model. By slug, in world units. */
export const COVERED_PARTS: Record<string, Omit<CloudPatch, "id">> = {
  // Laboon stays out in the open: the reader sees the scars from the start, and only later the mark Luffy paints on them.
  "twin-capes": { x: -2862, z: 2160, width: 105, depth: 215 },
  // The Gate of Justice is so tall that, seen from the south, it stands well north of its own feet. It also stands
  // apart from its island, out at sea: these two boxes reach over to it (the one of Impel Down is in HIDDEN_PARTS).
  "enies-lobby": { x: 6235, z: 2510, width: 670, depth: 450 },
  "impel-down": { x: 6810, z: 3230, width: 400, depth: 335 },
  marineford: { x: 7140, z: 2475, width: 595, depth: 565 },
  // The head of the stone snake, on top of the mountain, names who lives there.
  "amazon-lily": { x: 5995, z: 3140, width: 365, depth: 455 },
  // The black sail stands 190 above the sea: from the south it shows well north of the ship.
  "thriller-bark": { x: 6460, z: 1765, width: 390, depth: 500 },
  // The treetops, 125 up, show north of the ground they grow from.
  sabaody: { x: 7240, z: 1840, width: 520, depth: 520 },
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
      y: skyHeight(terrain.position[1]),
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
          y: skyHeight(island.coordinates.y),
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
