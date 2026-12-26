import type { WikiMapItem } from "@/types/wiki";

/** A patch of map under fog: an ellipse, soft at the edges. Cover odd shapes with several. */
export interface FogArea {
  id: string;
  x: number;
  z: number;
  /** Height of the ground under it — 0 for anything at sea level. */
  y?: number;
  radiusX: number;
  radiusZ: number;
}

/** Parts of the map that stay hidden no matter how far the reader is: lands the story
 *  never showed. Add an entry to hide anything — nothing else is needed. */
export const HIDDEN_AREAS: FogArea[] = [];

/** How far past an island's own edge the fog reaches, so its outline can't be guessed. */
const ISLAND_MARGIN = 1.2;
const MIN_RADIUS = 15;

/**
 * Every patch of fog the map may need, each with whether it's up right now. Areas that are
 * down stay in the list so they can fade out instead of vanishing. A place the reader hasn't
 * reached and a land that never appeared look exactly the same on purpose: if they didn't,
 * the fog itself would tell where the story is going.
 */
export function fogAreas(
  islands: WikiMapItem[],
  activeArcOrder: number,
  islandRadius: number,
  hidden: FogArea[] = HIDDEN_AREAS,
): (FogArea & { up: boolean })[] {
  return [
    ...hidden.map((area) => ({ ...area, up: true })),
    ...islands.map((island) => {
      const radius = Math.max(islandRadius * island.scale * ISLAND_MARGIN, MIN_RADIUS);
      const { x, y, z } = island.coordinates;

      return {
        id: `island:${island.id}`,
        x,
        y,
        z,
        radiusX: radius,
        radiusZ: radius,
        up: island.firstAppearanceGlobalOrder > activeArcOrder,
      };
    }),
  ];
}
