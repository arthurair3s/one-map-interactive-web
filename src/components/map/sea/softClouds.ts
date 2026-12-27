/** One soft cloud: center and reach, east-west and north-south, in world units. */
export interface SoftCloud {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  /** From 0 to 1: how much it hides where it's thickest. */
  density: number;
}

/** Most a single area gets. The shader loops over them. */
export const MAX_CLOUDS = 10;
/** The angle seeds spread by in a sunflower: scattered, but never all on one side. */
const GOLDEN_ANGLE = 2.39996;

/** Always the same number for the same place: clouds shouldn't change between visits. */
function chance(seed: number) {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * The clouds that happen to be over an area: more of them as it grows, no two alike. They hint that
 * there's something there, they aren't a lid made to its measure: some hang half over the water, and
 * the land shows through the gaps between them.
 */
export function cloudsOver({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }): SoftCloud[] {
  const place = Math.abs(x * 0.37 + z * 0.73);
  const across = Math.sqrt(width * depth);
  const count = Math.min(MAX_CLOUDS, Math.max(3, Math.round(2 + across / 17)));

  return Array.from({ length: count }, (_, index) => {
    const seed = index + 1 + place;
    const angle = index * GOLDEN_ANGLE + place + (chance(seed) - 0.5) * 0.9;
    const out = Math.sqrt((index + 0.4) / count) * (0.5 + chance(seed + 9) * 0.12);
    // From a scrap to a big one, and long the way the wind blows.
    const size = (across / Math.sqrt(count)) * (0.52 + chance(seed + 21) * 0.5);
    const stretch = 1.05 + chance(seed + 33) * 0.4;

    return {
      x: x + Math.cos(angle) * out * width,
      z: z + Math.sin(angle) * out * depth,
      radiusX: size * stretch,
      radiusZ: size,
      density: 0.72 + chance(seed + 45) * 0.22,
    };
  });
}

/** Seconds a gust takes to carry a group of clouds away, or to bring it. */
const GUST = 3.8;

/**
 * Where the wind has a group of clouds: -1 upwind and out of sight, 0 over the place, 1 downwind and
 * gone. They always travel the same way: blown off to one side, and back from the other. Someone who
 * changes their mind halfway through sees them turn back instead of jumping.
 */
export function blow(phase: number, covering: boolean, seconds: number) {
  if (!covering) return Math.min(1, phase + seconds / GUST);
  const from = phase >= 1 ? -1 : phase;

  return from < 0 ? Math.min(0, from + seconds / GUST) : Math.max(0, from - seconds / GUST);
}
