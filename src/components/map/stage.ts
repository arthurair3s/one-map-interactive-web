import type { CameraTarget } from "./IsometricCamera";
import type { CloudRingProps } from "./CloudRing";
import type { CloudBay } from "./sea/CloudCover";
import type { SeaArea } from "./sea/StillWater";

/** Ground a model takes up, as a box: names would rather hang elsewhere. */
export interface Ground {
  x: number;
  z: number;
  width: number;
  depth: number;
}

/** A name on the map with no page behind it. */
export interface Landmark {
  slug: string;
  /** Not translated: it's what everyone calls it. */
  name: string;
  x: number;
  z: number;
  /** Where it stands when there's no room below. */
  zAbove?: number;
  /** How wide the thing it names is. */
  width: number;
}

/** Where the edges of the view stop, up close and from afar. In between, one turns into the other. */
export interface ViewLimits {
  /** Up to CLOSE_HEIGHT: the camera is lower than the cliffs, so it stays off them. */
  close: SeaArea;
  /** From WIDE_HEIGHT on: high enough to look at the whole stage, its edges included. */
  wide: SeaArea;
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
  /** Where the names of the islands may not go: the barriers, and beyond the open sides. */
  ground: Ground[];
}

/**
 * From the Red Line, in the west, to the Calm Belt, in the south. North and east just end.
 *
 * The Grand Line decides the size of the Reverse Mountain, not the other way around: 1200 units
 * from belt to belt, 260 for each Calm Belt, and the mountain spans all of it (docs/3d-pipeline.md §2).
 */
export const EAST_BLUE: Stage = {
  limits: {
    close: { west: -2880, east: 640, north: -900, south: 1420 },
    wide: { west: -4660, east: 640, north: -900, south: 2130 },
  },
  opening: [{ x: -4640, z: 1860 }, { x: 400, z: 0 }],
  barriers: [
    { slug: "red-line", modelPath: "/models/red-line.glb", position: [-3509.1, 0, 434.7] },
    { slug: "reverse-mountain", modelPath: "/models/reverse-mountain.glb", position: [-3494.7, 0, 1906] },
  ],
  calmBelts: [{ west: -2960, east: 1700, north: 1000, south: 1260 }],
  // Past the mountain there are other seas, and south of the belt a first glimpse of the Grand Line.
  // Clouds hide the rest of both, and opens around the mountain so it can be seen whole.
  cover: { clear: { west: -4200, south: 1480 }, bay: { x: -3300, z: 1860, radius: 1000, push: 720 } },
  cloudRings: [{ center: [-3500, 760, 1860], radius: 330, count: 10, size: 270 }],
  landmarks: [
    { slug: "reverse-mountain", name: "Reverse Mountain", x: -2480, z: 1310, width: 1240 },
    { slug: "calm-belt", name: "Calm Belt", x: -900, z: 1085, width: 4000 },
  ],
  ground: [
    { x: -3500, z: -600, width: 1160, depth: 2200 },
    { x: -3500, z: 1400, width: 1240, depth: 1800 },
    // Past the last islands: a name out there would run off the opening view.
    { x: 1600, z: 300, width: 2080, depth: 3000 },
  ],
};

/** The stage the map is on. */
export const STAGE = EAST_BLUE;

const CLOSE_HEIGHT = 500;
const WIDE_HEIGHT = 1700;

/** Ground covered at sea level by a view from height 1, looking at 0: the camera's fixed tilt and
 *  field of view (IsometricCamera, useMapCamera) turned into plain numbers. The far half reaches
 *  further than the near one because the camera leans back. */
const REACH = { side: 0.455, far: 0.782, near: 0.447 };

/** Zoomed out past the whole stage there's nothing left to pan: it rests at `rest`, from one limit
 *  (0) to the other (1). */
const between = (value: number, min: number, max: number, rest: number) =>
  min > max ? max + (min - max) * rest : Math.min(max, Math.max(min, value));

/** The limits for a camera at a given height. */
export function limitsAt(height: number, { close, wide }: ViewLimits): SeaArea {
  const t = Math.min(1, Math.max(0, (height - CLOSE_HEIGHT) / (WIDE_HEIGHT - CLOSE_HEIGHT)));
  const mix = (side: keyof SeaArea) => close[side] + (wide[side] - close[side]) * t;

  return { west: mix("west"), east: mix("east"), north: mix("north"), south: mix("south") };
}

/** Keeps the edges of the view inside the limits. `aspect` is the screen's width over its height. */
export function clampToLimits({ x, z, height }: CameraTarget, aspect: number, limits: SeaArea): CameraTarget {
  const side = height * REACH.side * aspect;

  return {
    x: between(x, limits.west + side, limits.east - side, 0.5),
    // Closer to the southern limit: past the north there's more sea, past the south only clouds.
    z: between(z, limits.north + height * REACH.far, limits.south - height * REACH.near, 0.2),
    height,
  };
}

export const clampToStage = (target: CameraTarget, aspect: number) =>
  clampToLimits(target, aspect, limitsAt(target.height, STAGE.limits));
