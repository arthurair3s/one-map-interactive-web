import * as THREE from "three";

type Point = [number, number];

/** The arc in which the story gets to the sea train: before it, there's nothing to see. */
export const SEA_TRAIN_ARC = 15;

/**
 * Where the train stops, in order: the point of the rails in front of the middle of the platform, and which way they
 * run there, with the side the platform is on for someone looking ahead. They're the "halt" of each island in exports.json (docs repo), checked by `3d/pipeline.py verify`. The
 * little station where Kokoro lives is scenery, with the rails running straight through it.
 */
const STOPS = {
  water7: { at: [5373.48, 2286.2], heading: [-0.371, -0.929], platform: "right" },
  eniesLobby: { at: [5910.12, 2451.77], heading: [-0.342, 0.94], platform: "left" },
  stPoplar: { at: [5578.91, 2752.17], heading: [-0.867, -0.498], platform: "left" },
  sanFaldo: { at: [5078.19, 2732.75], heading: [-0.479, -0.878], platform: "left" },
  pucci: { at: [4678.18, 2428.24], heading: [-0.02, -1], platform: "left" },
  shiftStation: { at: [5030, 2250], heading: [1, 0], platform: "right" },
} satisfies Record<string, { at: Point; heading: Point; platform: "left" | "right" }>;

/** The rails run straight for as long as the platform does. */
const straight = ({ at: [x, z], heading: [dx, dz] }: { at: Point; heading: Point }): Point[] =>
  [-34, -17, 0, 17, 34].map((along) => [x + dx * along, z + dz * along]);

/**
 * One closed line, always in the same direction: the train never has to back out of a station, nor jump from one line
 * to another. Between the platforms the way is ours: open sea, clear of the islands and of the names under them.
 */
const CIRCUIT: Point[] = [
  ...straight(STOPS.water7),
  [5345, 2200], [5348, 2135], [5385, 2070], [5455, 2020], [5555, 2000], [5665, 2015], [5770, 2065], [5855, 2145], [5915, 2240], [5940, 2345],
  ...straight(STOPS.eniesLobby),
  [5875, 2560], [5840, 2655], [5795, 2740], [5735, 2795], [5665, 2800], [5635, 2786],
  ...straight(STOPS.stPoplar),
  [5485, 2700], [5410, 2680], [5325, 2690], [5245, 2735], [5185, 2790], [5135, 2808], [5106, 2792],
  ...straight(STOPS.sanFaldo),
  [5030, 2645], [4965, 2585], [4880, 2555], [4790, 2550], [4715, 2530], [4684, 2492],
  ...straight(STOPS.pucci),
  [4678, 2345], [4700, 2290], [4755, 2255], [4835, 2248], [4925, 2250],
  ...straight(STOPS.shiftStation),
  [5125, 2258], [5205, 2292], [5270, 2350], [5335, 2405], [5392, 2418], [5422, 2386], [5410, 2348],
];

/** The engine and its coaches, and from the middle of one to the middle of the next. */
export const CARS = 4;
export const CAR_GAP = 14.3;
/** From the middle of the engine back to the middle of the coaches: that's what stands at the platform. */
const TO_COACHES = 2 * CAR_GAP;

/** In world units per second. Slow enough to be scenery, not something to follow. */
const SPEED = 17;
/** It takes its time to get going, and to stop: speed gained per second. */
const PULL = 2.4;
/** Seconds at each platform, for people to get off and on. */
const REST = 11;
/** The map opens with it already on its way. */
const HEAD_START = REST + 9;

export interface Circuit {
  path: THREE.CatmullRomCurve3;
  length: number;
  /** How far along the line each stop is, in order. The first one is at 0 or right after it. */
  stops: number[];
}

/** The line, measured. */
export function seaCircuit(): Circuit {
  const path = new THREE.CatmullRomCurve3(CIRCUIT.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  path.arcLengthDivisions = 2400;
  const length = path.getLength();
  const steps = 2400;
  const spots = path.getSpacedPoints(steps);
  const stops = Object.values(STOPS).map(({ at: [x, z] }) => {
    const away = spots.map((spot) => Math.hypot(spot.x - x, spot.z - z));
    return (away.indexOf(Math.min(...away)) / steps) * length;
  });

  return { path, length, stops };
}

/** How long it takes from one platform to the next. */
function rideTime(distance: number) {
  const rampUp = SPEED / PULL;
  return distance > SPEED * rampUp ? distance / SPEED + rampUp : 2 * Math.sqrt(distance / PULL);
}

/** How far it has got, and how fast it goes, some time after leaving. */
function ride(distance: number, time: number): [number, number] {
  const total = rideTime(distance);
  if (time <= 0) return [0, 0];
  if (time >= total) return [distance, 0];
  // The second half is the first one, seen backwards.
  if (time > total / 2) {
    const [left, speed] = ride(distance, total - time);
    return [distance - left, speed];
  }
  const rampUp = Math.min(SPEED / PULL, total / 2);
  return time < rampUp ? [(PULL * time * time) / 2, PULL * time] : [(PULL * rampUp * rampUp) / 2 + SPEED * (time - rampUp), SPEED];
}

export interface TrainRun {
  /** How far along the line the engine is. The coaches come after it. */
  head: number;
  /** From 0, standing at a platform, to 1. */
  speed: number;
  /** How far down the ramps at the doors are, from 0 to 1: they go down once it has stopped, and up before it leaves. */
  open: number;
  /** The side they're on, for someone looking ahead. */
  side: "left" | "right";
}

/** Where the train is, given the clock of the sea: round and round, with a rest at every platform. */
export function trainAt(clock: number, { length, stops }: Circuit): TrainRun {
  const legs = stops.map((from, i) => (stops[(i + 1) % stops.length] - from + length) % length);
  const round = legs.reduce((sum, leg) => sum + REST + rideTime(leg), 0);
  let left = (((clock + HEAD_START) % round) + round) % round;
  let leg = 0;
  while (left >= REST + rideTime(legs[leg])) left -= REST + rideTime(legs[leg++]);
  const [gone, speed] = ride(legs[leg], left - REST);
  const open = Math.min(1, Math.max(0, Math.min(left - 0.6, REST - 0.6 - left)));

  return { head: (stops[leg] + gone + TO_COACHES) % length, speed: speed / SPEED, open, side: Object.values(STOPS)[leg].platform };
}
