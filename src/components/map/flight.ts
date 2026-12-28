import type { CameraTarget } from "./IsometricCamera";

export interface Flight {
  /** In seconds: longer trips take a little longer. */
  duration: number;
  /** Where the camera is, from 0 (start) to 1 (arrival). */
  at: (progress: number) => CameraTarget;
}

/** Leaves and arrives slowly, with no rush in between. */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The way from one view to another as a straight line, zoom included. On screen it's a zoom on a
 * fixed point, as with the cursor over the place: it grows and glides to the middle, and never
 * turns nor backs up.
 */
export function planFlight(from: CameraTarget, to: CameraTarget): Flight {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const zoom = to.height / from.height;
  const pan = Math.hypot(dx, dz) / Math.max(from.height, to.height);

  return {
    duration: Math.min(1.8, 0.7 + 0.25 * (Math.abs(Math.log(zoom)) + pan)),
    at: (progress) => {
      if (progress >= 1) return to;

      const t = ease(progress);
      // Height changes by the same factor in equal times, which is what an even zoom looks like.
      // The ground follows the height, not the time: that's what keeps the line straight.
      const along = Math.abs(zoom - 1) < 0.001 ? t : (zoom ** t - 1) / (zoom - 1);
      return { x: from.x + dx * along, z: from.z + dz * along, height: from.height * zoom ** t };
    },
  };
}
