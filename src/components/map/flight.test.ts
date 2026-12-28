import { describe, expect, it } from "vitest";
import { planFlight } from "./flight";

const steps = Array.from({ length: 101 }, (_, i) => i / 100);
/** How far the destination is from the middle of the screen, as a fraction of the view. */
const offsets = (from: Parameters<typeof planFlight>[0], to: Parameters<typeof planFlight>[1]) => {
  const flight = planFlight(from, to);
  return steps.map((step) => {
    const { x, z, height } = flight.at(step);
    return { x: (to.x - x) / height, z: (to.z - z) / height };
  });
};

const wide = { x: -2120, z: 870, height: 3250 };
const close = { x: -2658, z: 839, height: 287 };
const neighbor = { x: -2500, z: 900, height: 287 };

describe("planFlight", () => {
  it("leaves from one view and arrives at the other", () => {
    const { at } = planFlight(wide, close);

    expect(at(0)).toEqual(wide);
    expect(at(1)).toEqual(close);
    expect(at(1.4)).toEqual(close);
  });

  // The first version panned first and zoomed later, and the island went to the middle and back.
  it.each([
    ["zooming in", wide, close],
    ["zooming out", close, wide],
    ["at the same height", close, neighbor],
  ])("brings the place to the middle without ever backing up or turning, %s", (_, from, to) => {
    const path = offsets(from, to);
    const heading = Math.atan2(path[0].z, path[0].x);

    path.slice(1).forEach((point, i) => {
      expect(Math.hypot(point.x, point.z)).toBeLessThanOrEqual(Math.hypot(path[i].x, path[i].z) + 1e-9);
      if (Math.hypot(point.x, point.z) > 1e-6) expect(Math.atan2(point.z, point.x)).toBeCloseTo(heading, 6);
    });
  });

  it("only ever zooms one way", () => {
    const heights = steps.map((step) => planFlight(wide, close).at(step).height);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it("takes a little longer for a longer trip, within reason", () => {
    const short = planFlight(close, neighbor).duration;
    const long = planFlight(wide, close).duration;

    expect(long).toBeGreaterThan(short);
    expect(planFlight({ ...wide, x: 90000 }, close).duration).toBeLessThan(2);
  });
});
