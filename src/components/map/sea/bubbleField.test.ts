import { describe, expect, it } from "vitest";
import { bubblesOf } from "./bubbleField";
import { SABAODY_BUBBLES } from "./PlaceEffects";

describe("bubbles", () => {
  const all = bubblesOf(SABAODY_BUBBLES);

  it("are always the same ones, inside the area and within their limits", () => {
    expect(all).toHaveLength(SABAODY_BUBBLES.count);
    expect(bubblesOf(SABAODY_BUBBLES)).toEqual(all);

    const { x, y, z, width, depth, radius, seconds } = SABAODY_BUBBLES;
    for (const one of all) {
      expect(Math.abs(one.x - x)).toBeLessThanOrEqual(width / 2);
      expect(Math.abs(one.z - z)).toBeLessThanOrEqual(depth / 2);
      expect(one.y).toBe(y);
      expect(one.radius).toBeGreaterThanOrEqual(radius[0]);
      expect(one.radius).toBeLessThanOrEqual(radius[1]);
      expect(one.seconds).toBeGreaterThanOrEqual(seconds[0]);
      expect(one.seconds).toBeLessThanOrEqual(seconds[1]);
      expect(one.start).toBeGreaterThanOrEqual(0);
      expect(one.start).toBeLessThan(1);
      expect(one.sway).toBeGreaterThanOrEqual(0);
      expect(one.sway).toBeLessThan(Math.PI * 2);
    }
  });

  it("spread around the center, with more small ones than big ones", () => {
    const { x, z, radius } = SABAODY_BUBBLES;
    const mid = (radius[0] + radius[1]) / 2;

    expect(all.filter((one) => one.radius < mid).length).toBeGreaterThan(all.length / 2);
    expect(all.some((one) => one.x < x && one.z < z)).toBe(true);
    expect(all.some((one) => one.x > x && one.z < z)).toBe(true);
    expect(all.some((one) => one.x < x && one.z > z)).toBe(true);
    expect(all.some((one) => one.x > x && one.z > z)).toBe(true);
  });
});
