import { describe, expect, it } from "vitest";
import { clampToLimits, clampToStage, cliffsAt, highestView, STAGE } from "./stage";

const limits = { west: -1000, east: 1000, north: -800, south: 800 };

describe("clampToLimits", () => {
  it("leaves a view well inside the stage alone", () => {
    const target = { x: 120, z: -40, height: 400 };

    expect(clampToLimits(target, 1.6, limits)).toEqual(target);
  });

  it("stops the edge of the view, not its center, at each barrier", () => {
    const { x: west, z: south } = clampToLimits({ x: -5000, z: 5000, height: 400 }, 1.6, limits);
    const { x: east, z: north } = clampToLimits({ x: 5000, z: -5000, height: 400 }, 1.6, limits);

    expect(west).toBeCloseTo(-1000 + 400 * 0.455 * 1.6);
    expect(east).toBeCloseTo(1000 - 400 * 0.455 * 1.6);
    expect(south).toBeCloseTo(800 - 400 * 0.447);
    expect(north).toBeCloseTo(-800 + 400 * 0.782);
  });

  it("lets a closer view get nearer to the barrier", () => {
    const far = clampToLimits({ x: -5000, z: 0, height: 400 }, 1.6, limits);
    const close = clampToLimits({ x: -5000, z: 0, height: 100 }, 1.6, limits);

    expect(close.x).toBeLessThan(far.x);
  });

  it("centers the stage once the view is bigger than it", () => {
    expect(clampToLimits({ x: 700, z: 0, height: 2400 }, 1.6, limits).x).toBe(0);
  });

  it("never shows what's past the southern limit, however deep the view is", () => {
    for (const height of [300, 1400, 2400, 6000]) {
      for (const z of [-5000, 0, 5000]) {
        const view = clampToLimits({ x: 0, z, height }, 1.6, limits);

        expect(view.z + height * 0.447).toBeLessThanOrEqual(800.001);
      }
    }
  });

  it("never touches the zoom", () => {
    expect(clampToLimits({ x: 9999, z: 9999, height: 2400 }, 0.5, limits).height).toBe(2400);
  });
});

describe("highestView", () => {
  const deep = { ...limits, north: -8000 };

  it("shows the stage from side to side on a wide screen, lower the wider it is", () => {
    for (const aspect of [1.6, 2.1]) expect(highestView(aspect, deep) * 2 * 0.455 * aspect).toBeCloseTo(2000);
    expect(highestView(2.1, deep)).toBeLessThan(highestView(1.6, deep));
  });

  it("shows it from north to south when that takes less height", () => {
    for (const aspect of [0.5, 1]) expect(highestView(aspect, limits) * (0.782 + 0.447)).toBeCloseTo(1600);
  });

  it("never leaves a band of empty sea above the last islands, on any screen", () => {
    const { north } = STAGE.limits.edges;

    for (const aspect of [0.46, 0.75, 1.33, 1.6, 1.78, 2, 2.4, 3.5]) {
      for (const height of [90, 1500, 6000, 9300]) {
        const view = clampToStage({ x: 0, z: -9000, height }, aspect);

        expect(view.z - view.height * 0.782).toBeGreaterThanOrEqual(north - 0.001);
      }
    }
  });

  it("is as far back as the camera goes", () => {
    const far = clampToStage({ x: 0, z: 0, height: 50000 }, 2);

    expect(clampToStage({ ...far, height: far.height * 1.5 }, 2)).toEqual(far);
    expect(clampToStage({ x: 0, z: 0, height: 800 }, 2).height).toBe(800);
  });
});

describe("cliffsAt", () => {
  const view = { edges: { ...limits, west: -3000 }, cliffs: -900 };

  it("keeps a low camera off the cliffs, and lets a high one pass over them", () => {
    const at = (height: number) => clampToLimits({ x: -9000, z: 0, height }, 1.6, view.edges, cliffsAt(height, view)).x;

    expect(at(100)).toBe(-900);
    expect(at(900)).toBe(-900);
    expect(at(1700)).toBeCloseTo(-3000 + 1700 * 0.455 * 1.6);
  });

  it("opens up little by little while zooming out", () => {
    const west = [900, 1100, 1300, 1700].map((height) => cliffsAt(height, view));

    expect(west).toEqual([...west].sort((a, b) => b - a));
    expect(new Set(west).size).toBe(4);
  });
});
