import { describe, expect, it } from "vitest";
import { depthRange } from "./IsometricCamera";

/** Depth of the closest and of the farthest thing in view, at sea level, for a camera at height 1:
 *  the bottom and the top of the screen, with the camera's fixed tilt and field of view. */
const CLOSEST = 0.98;
const FARTHEST = 1.72;
const PEAK = 984;

describe("depthRange", () => {
  it("cuts nothing off, from the closest view to the whole map, peak included", () => {
    for (const height of [90, 400, 1200, 1500, 2600, 5000, 8300]) {
      const { near, far } = depthRange(height);

      if (height > PEAK) expect(near).toBeLessThanOrEqual(Math.max(20, (height - PEAK) * CLOSEST));
      expect(far).toBeGreaterThan(height * FARTHEST);
    }
  });

  it("looks for nothing close from afar, so thin layers don't flicker", () => {
    const { near, far } = depthRange(8300);

    expect(far / near).toBeLessThan(5);
  });
});
