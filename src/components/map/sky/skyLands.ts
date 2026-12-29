import { MIN_HEIGHT } from "@/hooks/useMapCamera";
import type { WikiMapItem } from "@/types/wiki";
import { TILT, type CameraTarget } from "../IsometricCamera";
import { skyHeight } from "../labelPlacement";
import type { Terrain } from "../terrains";

/** Ground up in the sky: center, height and size. */
export interface SkyLand {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
}

/** The lands in the sky, and the islands there that stand on none of them. `radius`: of an island at scale 1. */
export const skyLands = (terrains: Terrain[], islands: WikiMapItem[], radius: number): SkyLand[] =>
  [
    ...terrains.map(({ position: [x, y, z], width, depth }) => ({ x, y, z, width, depth })),
    ...islands
      .filter(({ slug }) => !terrains.some(({ places }) => places.includes(slug)))
      .map(({ coordinates, scale }) => ({ ...coordinates, width: 2 * radius * scale, depth: 2 * radius * scale })),
  ].filter(({ y }) => skyHeight(y) > 0);

/**
 * Keeps the camera over the islands in the sky: without it, zooming into one would go through the ground and
 * end at the sea. Looking at one, the camera stops as far from its ground as it does from the sea anywhere else;
 * leaving it, it may come down little by little.
 */
export function keepAbove({ x, z, height }: CameraTarget, lands: SkyLand[]): CameraTarget {
  const floor = lands.map((land) => {
    // What's in the middle of the screen at that height, which isn't what's there at sea level.
    const aside = Math.max(0, Math.abs(x - land.x) - land.width / 2);
    const along = Math.max(0, Math.abs(z + land.y * TILT - land.z) - land.depth / 2);
    return land.y + MIN_HEIGHT - Math.hypot(aside, along);
  });

  return { x, z, height: Math.max(height, ...floor) };
}
