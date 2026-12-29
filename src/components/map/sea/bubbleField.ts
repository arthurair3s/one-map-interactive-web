/** Where bubbles are born, and how far they get. World units and seconds. */
export interface BubbleField {
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  /** How high they go before they vanish. */
  top: number;
  count: number;
  /** From the smallest to the biggest. The bigger, the rarer and the slower. */
  radius: readonly [number, number];
  seconds: readonly [number, number];
}

export interface Bubble {
  x: number;
  y: number;
  z: number;
  radius: number;
  seconds: number;
  /** Where on the way up it is when the visit starts, from 0 to 1. */
  start: number;
  /** Which way it sways first, in radians. */
  sway: number;
}

/** The angle seeds spread by in a sunflower: scattered, but never all on one side. */
const GOLDEN_ANGLE = 2.39996;
/** How far off its place each one may be born. */
const SCATTER = 30;

const chance = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 3.7) * 43758.5453;
  return value - Math.floor(value);
};

/** The bubbles of a place: always the same ones, each with its own size and pace. */
export function bubblesOf({ x, y, z, width, depth, count, radius, seconds }: BubbleField): Bubble[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = index * GOLDEN_ANGLE;
    const out = Math.sqrt((index + 0.5) / count) / 2;
    const big = chance(index + 9) ** 2;

    return {
      x: x + Math.cos(angle) * out * (width - SCATTER) + (chance(index) - 0.5) * SCATTER,
      y,
      z: z + Math.sin(angle) * out * (depth - SCATTER) + (chance(index + 50) - 0.5) * SCATTER,
      radius: radius[0] + (radius[1] - radius[0]) * big,
      seconds: seconds[0] + (seconds[1] - seconds[0]) * big,
      start: chance(index + 21),
      sway: chance(index + 33) * Math.PI * 2,
    };
  });
}
