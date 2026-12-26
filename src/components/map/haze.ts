import { CAMERA_DISTANCE } from "./IsometricCamera";

/** Distances at which the haze starts and is complete, as multiples of the camera's own
 *  distance to what it looks at. The far edge of the view sits at about 1.5 of them. */
const START = 1.2;
const END = 2.2;

/** Never closer than this, so nearby views stay crisp. */
const MIN_START = 700;
const MIN_END = 2200;

/**
 * Haze belongs to the horizon, not to a fixed distance: with fixed values, framing a wider
 * map (which needs a higher camera) would wash out everything, islands included.
 */
export function hazeRange(cameraHeight: number) {
  const distance = cameraHeight * CAMERA_DISTANCE;

  return { near: Math.max(distance * START, MIN_START), far: Math.max(distance * END, MIN_END) };
}
