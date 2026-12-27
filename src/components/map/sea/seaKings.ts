import type { SeaArea } from "./StillWater";

/**
 * Every silhouette there is, after the ones in the manga: most Sea Kings are serpents of some sort,
 * and no two are alike. In the original, in order: Madara (spots), the red armored one (no name),
 * Tori (bird), Gyorome (goggle eyes), Uroko (scales), Chonmage (topknot), Shakure (jutting jaw) and
 * Kinkai no Nushi, the Lord of the Coast. SeaKings.tsx draws them; its shader uses this same order.
 */
export const SEA_KING_SHAPES = ["mottled", "armored", "birdy", "googly", "scaly", "topknot", "jutting", "moray"] as const;
export type SeaKingShape = (typeof SEA_KING_SHAPES)[number];

/** How it gets around: straight on, zigzagging, in a wide loop, in bursts, or turning back. */
type Swim = "cruise" | "weave" | "loop" | "dart" | "return";

/** What each one is like: the range of its length, how fast for its size, and how it may swim. */
const KINDS: Record<SeaKingShape, { length: [number, number]; pace: number; swims: readonly Swim[] }> = {
  mottled: { length: [260, 430], pace: 0.75, swims: ["cruise"] },
  armored: { length: [180, 370], pace: 1.3, swims: ["weave", "cruise", "loop"] },
  birdy: { length: [150, 310], pace: 1.05, swims: ["cruise", "weave", "return"] },
  googly: { length: [90, 220], pace: 1.2, swims: ["dart", "loop", "return"] },
  scaly: { length: [200, 390], pace: 0.9, swims: ["cruise", "weave"] },
  topknot: { length: [140, 300], pace: 0.8, swims: ["weave", "loop", "cruise"] },
  jutting: { length: [120, 260], pace: 1, swims: ["dart", "cruise", "return"] },
  moray: { length: [80, 210], pace: 1.7, swims: ["weave", "dart", "loop"] },
};

const GIANT_SWIMS: readonly Swim[] = ["cruise", "weave"];

export interface SeaKingState {
  x: number;
  z: number;
  /** Direction it swims in, in radians: 0 is east, positive turns towards the south. */
  heading: number;
  /** Nose to tail, in world units. */
  length: number;
  shape: SeaKingShape;
  /** How stout this one is, around 1. */
  girth: number;
  /** Strokes of its body or fins, in radians so far: faster swimmers beat faster. */
  stroke: number;
  /** 0 when it's too deep to see, 1 when it's as close to the surface as it gets. */
  presence: number;
}

/** Same numbers in, same number out, from 0 to 1. */
function pick(...seeds: number[]) {
  let h = 2166136261;
  for (const seed of seeds) h = Math.imul(h ^ Math.round(seed * 1000), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const clamp = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));

/** How much of its neighbors' stretch each one may use, so the belt doesn't look divided. */
const OVERLAP = 0.9;

/** The part of an area where one of `count` Sea Kings lives, along its longer side. Without this
 *  they'd bunch up: chance alone leaves crowds here and empty water there. */
export function stretchOf(area: SeaArea, index: number, count: number): SeaArea {
  const wide = area.east - area.west >= area.south - area.north;
  const [from, to] = wide ? [area.west, area.east] : [area.north, area.south];
  const size = (to - from) / count;
  const low = Math.max(from, from + size * (index - OVERLAP));
  const high = Math.min(to, from + size * (index + 1 + OVERLAP));

  return wide ? { ...area, west: low, east: high } : { ...area, north: low, south: high };
}

/** The path of one appearance, from u = 0 to 1, around its own middle: along the way it's going,
 *  and to the side. `reach` is the distance it covers, `room` how far to a side it may go. */
function path(swim: Swim, u: number, reach: number, room: number, chance: (n: number) => number): [number, number] {
  const bend = chance(20) < 0.5 ? 1 : -1;
  const turns = 1 + 1.6 * chance(21);
  const half = u - 0.5;

  switch (swim) {
    case "cruise":
      return [reach * half, bend * room * 0.35 * Math.sin(Math.PI * half)];
    case "weave":
      return [reach * half, bend * room * (0.35 + 0.5 * chance(22)) * Math.sin(2 * Math.PI * turns * half)];
    case "dart": {
      // Bursts and glides: always forwards, never at the same speed for long.
      const beats = 2 + Math.floor(3 * chance(23));
      return [reach * (half + (0.75 * Math.sin(2 * Math.PI * beats * u)) / (2 * Math.PI * beats)), bend * room * 0.5 * Math.sin(Math.PI * half * 1.4)];
    }
    case "loop":
    case "return": {
      // An oval: most of the way around it, or just out and back.
      const sweep = swim === "loop" ? 1.5 * Math.PI + chance(24) * Math.PI : Math.PI * 0.95;
      const side = room * (0.6 + 0.4 * chance(25));
      const width = Math.max(side, reach / sweep);
      const angle = sweep * half;
      return [width * Math.sin(angle), bend * side * Math.cos(angle)];
    }
  }
}

/**
 * Where a Sea King is at a given moment. It lives in turns: it comes up somewhere in the area,
 * swims for a while, sinks, and the next turn it's another animal, elsewhere — another shape, size,
 * build, speed and way of swimming. The draws never come around again, so neither does the scene.
 * Pure and repeatable: nothing has to be remembered between frames. It comes up inside `stretch`, and
 * never leaves `area`. `odds` is the chance of a turn having anyone in it at all, from 0 to 1.
 */
export function seaKingAt(
  index: number,
  time: number,
  area: SeaArea,
  { seed = 0, stretch = area, odds = 1 }: { seed?: number; stretch?: SeaArea; odds?: number } = {},
): SeaKingState {
  // Turns of different lengths, so the group never falls into step.
  const turn = 19 + 27 * pick(index, seed, 1);
  const clock = time / turn + pick(index, seed, 2) * 8;
  const round = Math.floor(clock);
  const into = clock - round;
  const chance = (n: number) => pick(index, seed, round, n);

  const shape = SEA_KING_SHAPES[Math.floor(chance(3) * SEA_KING_SHAPES.length)];
  const kind = KINDS[shape];
  const [small, large] = kind.length;
  // Most are middling; now and then, a giant.
  const length = small + (large - small) * chance(5) ** 1.6;
  // The bigger, the slower, and every one with a temper of its own.
  const speed = kind.pace * (30 - 16 * ((length - 70) / 330)) * (0.4 + 1.35 * chance(6) ** 1.3);

  const wide = area.east - area.west >= area.south - area.north;
  const reach = speed * turn;
  const across = wide ? area.south - area.north : area.east - area.west;
  // A giant has no room to turn around in: it only goes along the area.
  const giant = length > across * 0.7;
  const swims = giant ? GIANT_SWIMS : kind.swims;
  const swim = swims[Math.floor(chance(4) * swims.length)];
  // Along the area, at a slight angle: the further it swims, the less it may stray from the line.
  const slant = Math.min(0.15, (across * 0.3) / reach) * (2 * chance(8) - 1);
  const course = (wide ? 0 : Math.PI / 2) + (chance(7) < 0.5 ? 0 : Math.PI) + slant;
  const [cos, sin] = [Math.cos(course), Math.sin(course)];
  const stray = (Math.sin(Math.abs(slant)) * reach) / 2;
  const room = Math.max(6, (across / 2 - length * 0.22 - stray - 10) * (giant ? 0.4 : 1));

  // The whole path fits inside, body included.
  const [longSpan, shortSpan] = [reach / 2 + length / 2, stray + room + length * 0.22];
  const [spanX, spanZ] = wide ? [longSpan, shortSpan] : [shortSpan, longSpan];
  const homeX = clamp(stretch.west + (stretch.east - stretch.west) * chance(9), area.west + spanX, area.east - spanX);
  const homeZ = clamp(stretch.north + (stretch.south - stretch.north) * chance(10), area.north + spanZ, area.south - spanZ);

  const at = (u: number) => {
    const [along, aside] = path(swim, u, reach, room, chance);
    return [homeX + cos * along - sin * aside, homeZ + sin * along + cos * aside];
  };
  const [x, z] = at(into);
  const [beforeX, beforeZ] = at(into - 0.004);
  const [afterX, afterZ] = at(into + 0.004);

  // Up for most of the turn, but never for the same stretch of it.
  const rise = 0.04 + 0.14 * chance(11);
  const sink = 0.8 + 0.16 * chance(12);
  const fade = 0.1 + 0.08 * chance(13);
  const shows = chance(18) < odds;

  return {
    x,
    z,
    heading: Math.atan2(afterZ - beforeZ, afterX - beforeX),
    length,
    shape,
    girth: 0.8 + 0.45 * chance(14),
    stroke: time * (0.7 + speed / 22) * (0.8 + 0.4 * chance(15)) + chance(16) * 20,
    presence: !shows ? 0 : ease((into - rise) / fade) * ease((sink - into) / fade) * (0.72 + 0.28 * chance(17)),
  };
}
