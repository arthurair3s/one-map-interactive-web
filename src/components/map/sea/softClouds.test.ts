import { describe, expect, it } from "vitest";
import { blow, cloudsOver, MAX_CLOUDS, type SoftCloud } from "./softClouds";

const area = (width: number, depth: number) => ({ x: 100, z: -40, width, depth });
const sizes = [[25, 23], [46, 42], [97, 87], [115, 103], [240, 110], [110, 240]];

/** Share of an area with a cloud over it. */
function covered(clouds: SoftCloud[], width: number, depth: number) {
  let under = 0;
  for (let i = 0; i < 400; i++) {
    const [x, z] = [100 + (((i % 20) + 0.5) / 20 - 0.5) * width, -40 + ((Math.floor(i / 20) + 0.5) / 20 - 0.5) * depth];
    if (clouds.some((cloud) => Math.hypot((x - cloud.x) / cloud.radiusX, (z - cloud.z) / cloud.radiusZ) < 0.75)) under++;
  }
  return under / 400;
}

describe("cloudsOver", () => {
  it("never puts just one, and puts more over bigger places", () => {
    const count = (width: number, depth: number) => cloudsOver(area(width, depth)).length;

    expect(count(20, 18)).toBeGreaterThanOrEqual(3);
    expect(count(115, 103)).toBeGreaterThan(count(46, 42));
    expect(count(2000, 1500)).toBeLessThanOrEqual(MAX_CLOUDS);
  });

  it("hides a good part of the place, never all of it", () => {
    for (const [width, depth] of sizes) {
      const share = covered(cloudsOver(area(width, depth)), width, depth);

      expect(share, `${width}x${depth}`).toBeGreaterThan(0.45);
      expect(share, `${width}x${depth}`).toBeLessThan(0.92);
    }
  });

  it("isn't cut to the measure of the place: some hang past its edge", () => {
    for (const [width, depth] of sizes) {
      const past = cloudsOver(area(width, depth)).filter(
        (cloud) => Math.abs(cloud.x - 100) + cloud.radiusX > width * 0.6 || Math.abs(cloud.z + 40) + cloud.radiusZ > depth * 0.6,
      );

      expect(past.length, `${width}x${depth}`).toBeGreaterThan(0);
    }
  });

  it("makes each one its own size and density", () => {
    const clouds = cloudsOver(area(240, 110));

    expect(new Set(clouds.map(({ radiusX }) => radiusX.toFixed(2))).size).toBe(clouds.length);
    expect(new Set(clouds.map(({ density }) => density.toFixed(3))).size).toBe(clouds.length);
  });

  it("is the same every time", () => {
    expect(cloudsOver(area(97, 87))).toEqual(cloudsOver(area(97, 87)));
  });
});

describe("blow", () => {
  it("carries them off downwind, and stops there", () => {
    expect(blow(0, false, 0.5)).toBeGreaterThan(0);
    expect(blow(0, false, 60)).toBe(1);
    expect(blow(1, false, 1)).toBe(1);
  });

  it("brings them back from upwind, and leaves them over the place", () => {
    expect(blow(1, true, 0.5)).toBeLessThan(0);
    expect(blow(-0.5, true, 60)).toBe(0);
    expect(blow(0, true, 1)).toBe(0);
  });

  it("turns them back when they were only halfway gone", () => {
    const back = blow(0.4, true, 0.2);

    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThan(0.4);
  });
});
