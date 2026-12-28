import type { SeaArea } from "./StillWater";

/**
 * Every silhouette there is, after the ones in the manga: most Sea Kings are serpents of some sort,
 * and no two are alike. In the original, in order: Madara (spots), the red armored one (no name),
 * Tori (bird), Gyorome (goggle eyes), Uroko (scales), Chonmage (topknot), Shakure (jutting jaw) and
 * Kinkai no Nushi, the Lord of the Coast. SeaKings.tsx draws them; its shader uses this same order.
 */
export const SEA_KING_SHAPES = ["mottled", "armored", "birdy", "googly", "scaly", "topknot", "jutting", "moray"] as const;
export type SeaKingShape = (typeof SEA_KING_SHAPES)[number];

/** How it gets around: straight on, zigzagging, turning around once, or once at each end. */
type Swim = "cruise" | "weave" | "return" | "loop";

/**
 * How a body pushes water, in body lengths. Taken from how real ones swim: a wave starts at the head
 * and grows on its way to the tail, and each beat of the tail carries the animal about half its length.
 */
interface Stroke {
  /** From one crest of the wave to the next. */
  wave: number;
  /** How far to each side the nose and the tip of the tail go. */
  nose: number;
  tail: number;
  /** How much of the front stays firm: 1 bends evenly, more leaves the work to the tail. */
  firm: number;
  /** Distance covered by each beat. */
  stride: number;
  /** From 0, never stops beating, to 1: a few strong beats, then it glides with the body straight. */
  glide: number;
}

/** Serpents: the whole body is the wave, and it hardly ever stops. */
const EEL: Stroke = { wave: 0.68, nose: 0.018, tail: 0.085, firm: 1.2, stride: 0.44, glide: 0.35 };
/** Heavier bodies: the head and chest lead, the tail pushes. */
const FISH: Stroke = { wave: 1.02, nose: 0.016, tail: 0.1, firm: 2.3, stride: 0.6, glide: 0.85 };

/** What each one is like: the range of its length, how fast for its size, and how it may swim. */
const KINDS: Record<SeaKingShape, { length: [number, number]; pace: number; swims: readonly Swim[]; stroke: Stroke }> = {
  mottled: { length: [260, 430], pace: 0.75, swims: ["cruise"], stroke: { ...FISH, tail: 0.085, glide: 0.6 } },
  armored: { length: [180, 370], pace: 1.3, swims: ["weave", "cruise", "loop"], stroke: EEL },
  birdy: { length: [150, 310], pace: 1.05, swims: ["cruise", "weave", "return"], stroke: { ...EEL, wave: 0.8 } },
  googly: { length: [90, 220], pace: 1.2, swims: ["cruise", "loop", "return"], stroke: { ...FISH, tail: 0.07, glide: 1 } },
  scaly: { length: [200, 390], pace: 0.9, swims: ["cruise", "weave"], stroke: { ...EEL, wave: 0.85, firm: 1.6, glide: 0.5 } },
  topknot: { length: [140, 300], pace: 0.8, swims: ["weave", "loop", "cruise"], stroke: EEL },
  jutting: { length: [120, 260], pace: 1, swims: ["cruise", "return"], stroke: FISH },
  moray: { length: [80, 210], pace: 1.7, swims: ["weave", "cruise", "loop"], stroke: { ...EEL, wave: 0.6, glide: 0.5 } },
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
  /** Beats of its tail so far, in radians. */
  stroke: number;
  /** How open its fins are: 0 against the body, while it beats its tail, 1 spread out to glide. */
  spread: number;
  /** Its spine from nose to tail: where each point is, and how close to the surface. */
  spine: { x: number; z: number; presence: number }[];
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
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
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

/** The tightest circle a body can turn in, in body lengths, and the tightest bend while it swims along. */
const TIGHTEST_TURN = 0.3;
const TIGHTEST_BEND = 0.8;

/** The path of one appearance, from u = 0 to 1, around its own middle: along the way it's going,
 *  and to the side. `reach` is the distance it covers, `room` how far to a side it may go. */
function pathOf(swim: Swim, reach: number, room: number, length: number, chance: (n: number) => number) {
  const bend = chance(20) < 0.5 ? 1 : -1;

  // It turns around with its whole body: a stretch, half a circle, and back beside the way it came.
  // One too big for the turn swims on instead.
  const radius = room * (0.65 + 0.35 * chance(25));
  const turnsAround = swim === "return" ? 1 : swim === "loop" ? 2 : 0;
  if (turnsAround > 0 && radius > length * TIGHTEST_TURN && reach > radius * 4 * turnsAround) {
    const half = Math.PI * radius;
    const middle = swim === "loop" ? (reach - 2 * half) / 2 : 0;
    return (u: number): [number, number] => {
      const gone = Math.abs(reach * (u - 0.5));
      const back = u < 0.5 ? -1 : 1;
      if (swim === "return") {
        const angle = Math.min(gone / radius, Math.PI / 2);
        return [radius * Math.cos(angle) - Math.max(0, gone - half / 2) + reach / 4, bend * back * radius * Math.sin(angle)];
      }
      if (gone < middle / 2) return [back * gone, -bend * radius];
      const angle = Math.min((gone - middle / 2) / radius, Math.PI);
      return [back * (middle / 2 + radius * Math.sin(angle) - Math.max(0, gone - middle / 2 - half)), -bend * radius * Math.cos(angle)];
    };
  }

  // Two bends of different lengths on top of each other: it never swims a ruler-straight line, nor
  // the same curve twice. As wide as they fit without folding the body.
  const turns = swim === "weave" ? 1 + 1.4 * chance(21) : 0.45 + 0.4 * chance(21);
  const sway = (n: number, wide: number) => bend * Math.min(room * wide, (reach / (2 * Math.PI * n)) ** 2 / (length * TIGHTEST_BEND));
  const [slow, quick] = [sway(turns, swim === "weave" ? 0.65 : 0.4), sway(turns * 2.3, 0.2)];
  const start = chance(22) * 6;
  return (u: number): [number, number] => [
    reach * (u - 0.5),
    slow * Math.sin(2 * Math.PI * turns * (u - 0.5)) + quick * Math.sin(2 * Math.PI * turns * 2.3 * u + start),
  ];
}

/** Points along a spine, counting both ends. */
export const SPINE = 49;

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
  const pace = kind.pace * 1.6 * (30 - 16 * ((length - 70) / 330)) * (0.4 + 1.35 * chance(6) ** 1.3);

  const wide = area.east - area.west >= area.south - area.north;
  const reach = Math.min(pace * turn, 0.75 * (wide ? area.east - area.west : area.south - area.north));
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

  const { wave, nose, tail, firm, stride, glide } = kind.stroke;
  const path = pathOf(swim, reach, room, length, chance);
  const at = (u: number) => {
    const [along, aside] = path(u);
    return [homeX + cos * along - sin * aside, homeZ + sin * along + cos * aside];
  };

  // It pushes, then rests: beats, speed and fins all follow the same effort. The speed comes a little
  // after the beats that make it, and no two efforts take the same time.
  const beats = reach / (stride * length);
  const efforts = Math.max(0.5, beats / (2.6 + 1.6 * chance(23)));
  const rhythm = 2 * Math.PI * efforts;
  const effortAt = (u: number) => rhythm * u + 0.7 * Math.sin(rhythm * u * 0.37 + chance(15) * 6) + chance(16) * 6;
  const swum = into + (0.38 * glide * Math.sin(effortAt(into) - 0.9)) / rhythm;
  const stroke = 2 * Math.PI * (beats * (into + (0.75 * glide * Math.sin(effortAt(into))) / rhythm) + chance(16) * 3);
  const push = (u: number) => 0.5 + 0.5 * Math.cos(effortAt(u));

  // Up for most of the turn, but never for the same stretch of it. Each part of the body comes up
  // and goes down where the head did, so it doesn't just fade in.
  const lag = Math.min(0.14, (length * 0.5) / reach);
  const rise = lag + 0.02 + 0.1 * chance(11);
  const sink = 1 - lag - 0.02 - 0.1 * chance(12);
  const fade = 0.09 + 0.06 * chance(13);
  const height = chance(18) < odds ? 0.72 + 0.28 * chance(17) : 0;
  const presenceAt = (u: number) => height * ease((u - rise) / fade) * ease((sink - u) / fade);

  const [x, z] = at(swum);
  const [beforeX, beforeZ] = at(swum - 0.002);
  const [afterX, afterZ] = at(swum + 0.002);

  const spine: SeaKingState["spine"] = [];
  if (height > 0) {
    // The body lies along the way it swam, and the wave runs down it from there.
    const span = length / (SPINE - 1);
    const stepAt = (u: number) => {
      const [ax, az] = at(u - 0.002);
      const [bx, bz] = at(u + 0.002);
      const far = Math.hypot(bx - ax, bz - az);
      return { u: (0.004 * span) / far, tx: (bx - ax) / far, tz: (bz - az) / far };
    };
    let u = swum;
    for (let i = 0; i < (SPINE - 1) / 2; i++) u += stepAt(u).u;
    for (let i = 0; i < SPINE; i++) {
      const s = i / (SPINE - 1);
      const { u: step, tx, tz } = stepAt(u);
      const [px, pz] = at(u);
      const strength = mix(1 - 0.8 * glide, 1, push(into - s / (wave * beats)));
      const side = length * strength * mix(nose, tail, s ** firm) * Math.sin((2 * Math.PI * s) / wave - stroke);
      spine.push({ x: px - tz * side, z: pz + tx * side, presence: presenceAt(into + lag * (1 - 2 * s)) });
      u -= step;
    }
  }

  return {
    x,
    z,
    heading: Math.atan2(afterZ - beforeZ, afterX - beforeX),
    length,
    shape,
    girth: 0.8 + 0.45 * chance(14),
    stroke,
    spread: 1 - push(into),
    spine,
    presence: presenceAt(into),
  };
}
