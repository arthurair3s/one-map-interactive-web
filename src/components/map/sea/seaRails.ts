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
  water7: { at: [5433.48, 2286.2], heading: [-0.371, -0.929], platform: "right" },
  eniesLobby: { at: [6331.7, 2559.86], heading: [0.574, 0.819], platform: "left" },
  stPoplar: { at: [5488.91, 2682.17], heading: [-0.867, -0.498], platform: "left" },
  sanFaldo: { at: [5048.19, 2522.75], heading: [-0.479, -0.878], platform: "left" },
  pucci: { at: [5078.18, 2148.24], heading: [-0.02, -1], platform: "left" },
  shiftStation: { at: [5238, 2186], heading: [1, 0], platform: "right" },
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
  [5406, 2205], [5404, 2145], [5430, 2083], [5490, 2035], [5580, 2012], [5690, 2022], [5795, 2078], [5890, 2190], [5975, 2330], [6080, 2432], [6200, 2462], [6276, 2490],
  ...straight(STOPS.eniesLobby),
  [6364, 2632], [6335, 2668], [6270, 2676], [6150, 2645], [6000, 2590], [5850, 2560], [5730, 2575], [5640, 2635], [5580, 2690], [5548, 2708],
  ...straight(STOPS.stPoplar),
  [5400, 2640], [5320, 2622], [5220, 2628], [5140, 2622], [5092, 2594],
  ...straight(STOPS.sanFaldo),
  [5020, 2455], [5030, 2405], [5062, 2335], [5080, 2265],
  ...straight(STOPS.pucci),
  [5082, 2078], [5108, 2052], [5140, 2060], [5157, 2095], [5164, 2140], [5180, 2174],
  ...straight(STOPS.shiftStation),
  [5312, 2200], [5345, 2245], [5368, 2298], [5393, 2342], [5422, 2360], [5445, 2348],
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
