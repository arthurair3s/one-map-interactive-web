import type { CameraTarget } from "./IsometricCamera";
import type { CloudRingProps } from "./CloudRing";
import type { CloudBay } from "./sea/CloudCover";
import type { SeaArea } from "./sea/StillWater";

/** A name on the map with no page behind it. */
export interface Landmark {
  slug: string;
  /** Not translated: it's what everyone calls it. */
  name: string;
  /** Center of the name, over the thing itself. */
  position: [number, number, number];
  /** Height of the letters, in world units (labelPlacement.ts). */
  size: number;
}

export interface ViewLimits {
  /** Where the edges of the view stop. */
  edges: SeaArea;
  /** How far west the camera itself goes while it's lower than the cliffs there: right off them, close
   *  enough for a place at their foot to be in the middle of the screen. Higher up, it passes over them. */
  cliffs: number;
}

/**
 * The part of the world on the map right now, and everything that closes it in. A stage is only
 * data: StageEdges.tsx puts the pieces together (sea/), so another sea is another object like
 * EAST_BLUE, not more components. World units, like everything on the map: +x is east, +z south.
 */
export interface Stage {
  limits: ViewLimits;
  /** What the first view has to fit besides the islands. */
  opening: { x: number; z: number }[];
  /** Models that stand on the edge. Always there: they're not stops in the journey. Positions
   *  come from exports.json, in the docs repo (docs/3d-pipeline.md). */
  barriers: { slug: string; modelPath: string; position: [number, number, number] }[];
  calmBelts: SeaArea[];
  /** Sides hidden by clouds, and where they start on each. */
  cover: { clear: Partial<SeaArea>; bay?: CloudBay };
  /** Around the peaks that are taller than the weather. */
  cloudRings: CloudRingProps[];
  landmarks: Landmark[];
}

/** From one side of the Red Line to the other: the East Blue is as wide as the first half of the Grand
 *  Line, like on any map of this world. Numbers from 3d/scripts/layout.py, in the docs repo. */
const WEST = -2866;
const EAST = 7634;
/** How far north the map scrolls: a stretch of open sea above the last islands, and no further. */
const NORTH = -4100;
/** Each Calm Belt, from north to south. The Grand Line is what's left between them. */
const NORTH_BELT = { north: 920, south: 1260 };
const SOUTH_BELT = { north: 3060, south: 3400 };

/**
 * From one coast of the Red Line to the other, and to the far side of the Grand Line: the second Calm Belt
 * is the last thing to be seen, never the South Blue. The Red Line closes the east as well, under
 * clouds. The north stays open, with nothing drawn over it: it just doesn't scroll far past the last islands.
 *
 * The Grand Line decides the size of the Reverse Mountain, not the other way around: 1800 units
 * from belt to belt, 340 for each Calm Belt, and the mountain spans all of it (docs/3d-pipeline.md §2).
 */
export const EAST_BLUE: Stage = {
  limits: {
    edges: { west: -5300, east: EAST + 620, north: NORTH, south: SOUTH_BELT.south },
    cliffs: WEST + 16,
  },
  // Further south than the stage goes: the limits stop the view right at the second belt. And closer to the west
  // than to the east: a screen that fits the stage from north to south may not fit it from side to side, and it's
  // the Reverse Mountain that has to be there.
  opening: [{ x: -5110, z: 7000 }, { x: EAST - 1000, z: 0 }],
  barriers: [
    { slug: "red-line", modelPath: "/models/red-line.glb", position: [-3492.1, 0, -2018.3] },
    { slug: "reverse-mountain", modelPath: "/models/reverse-mountain.glb", position: [-3494.7, 0, 2192.3] },
    { slug: "red-line-east", modelPath: "/models/red-line-east.glb", position: [8158.8, 0, -1968] },
  ],
  calmBelts: [
    { west: WEST - 94, east: EAST + 900, ...NORTH_BELT },
    // Drawn a little further than the view goes, or its soft edge would show the South Blue.
    { west: WEST - 94, east: EAST + 900, north: SOUTH_BELT.north, south: SOUTH_BELT.south + 100 },
  ],
  // Past the Red Line, on both sides, and past the second belt there are other seas. Clouds hide them. In the
  // east they start right at the coast, over the continent itself: the map ends there, and what's beyond is only
  // hinted at. In the west they stay behind the mountain, so it can be seen whole. In the south they start where the belt ends, off the islands that stand on it.
  cover: { clear: { west: -4200, east: EAST - 60, south: SOUTH_BELT.south }, bay: { x: -4300, z: 1900, radius: 800, push: 350 } },
  cloudRings: [{ center: [-3500, 760, 2160], radius: 330, count: 10, size: 270 }],
  landmarks: [
    { slug: "reverse-mountain", name: "Reverse Mountain", position: [-3270, 500, 1050], size: 90 },
    { slug: "calm-belt", name: "Calm Belt", position: [2400, 0, 1090], size: 110 },
    { slug: "grand-line", name: "Grand Line", position: [1550, 0, 2000], size: 110 },
  ],
};

/** The stage the map is on. */
export const STAGE = EAST_BLUE;

/** Up to here the camera stays off the cliffs, and from WIDE_HEIGHT on they don't hold it back at all. */
const CLIFF_HEIGHT = 950;
const WIDE_HEIGHT = 1700;

/** Ground covered at sea level by a view from height 1, looking at 0: the camera's fixed tilt and
 *  field of view (IsometricCamera, useMapCamera) turned into plain numbers. The far half reaches
 *  further than the near one because the camera leans back. */
const REACH = { side: 0.455, far: 0.782, near: 0.447 };

/** Zoomed out past the whole stage there's nothing left to pan: it rests at `rest`, from one limit
 *  (0) to the other (1). */
const between = (value: number, min: number, max: number, rest: number) =>
  min > max ? max + (min - max) * rest : Math.min(max, Math.max(min, value));

/** How far west a camera at a given height goes, wherever the edge of its view is. */
export function cliffsAt(height: number, { cliffs, edges }: ViewLimits): number {
  const t = Math.min(1, Math.max(0, (height - CLIFF_HEIGHT) / (WIDE_HEIGHT - CLIFF_HEIGHT)));

  return cliffs + (edges.west - cliffs) * t;
}

/** Keeps the edges of the view inside the limits, and the camera itself east of `cliffs`. `aspect` is
 *  the screen's width over its height. */
export function clampToLimits({ x, z, height }: CameraTarget, aspect: number, limits: SeaArea, cliffs = -Infinity): CameraTarget {
  const side = height * REACH.side * aspect;

  return {
    x: between(x, Math.max(limits.west + side, cliffs), limits.east - side, 0.5),
    // Never past the southern limit, where the next sea begins: what's left over goes to the north.
    z: between(z, limits.north + height * REACH.far, limits.south - height * REACH.near, 0),
    height,
  };
}

/** The highest view with nothing but the stage in it. Any further back it would be wider than the stage, or
 *  deeper, and what's left over would be a band of empty sea above the last islands. */
export const highestView = (aspect: number, { west, east, north, south }: SeaArea) =>
  Math.min((east - west) / (2 * REACH.side * aspect), (south - north) / (REACH.far + REACH.near));

export const clampToStage = (target: CameraTarget, aspect: number) => {
  const { limits } = STAGE;
  const height = Math.min(target.height, highestView(aspect, limits.edges));

  return clampToLimits({ ...target, height }, aspect, limits.edges, cliffsAt(height, limits));
};
