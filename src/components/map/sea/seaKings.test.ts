import { describe, expect, it } from "vitest";
import { SEA_KING_SHAPES, seaKingAt, stretchOf } from "./seaKings";

const area = { west: -3000, east: 700, north: 1000, south: 1230 };
const moments = Array.from({ length: 600 }, (_, i) => i * 0.5);
const everyone = [0, 1, 2, 3, 4, 5, 6, 7];

describe("seaKingAt", () => {
  it("gives the same answer for the same moment", () => {
    expect(seaKingAt(2, 41.5, area)).toEqual(seaKingAt(2, 41.5, area));
  });

  it("stays inside the area for as long as it can be seen, even the fast ones", () => {
    let out = 0;
    for (let index = 0; index < 30; index++) {
      const home = stretchOf(area, index, 30);
      for (let time = 0; time < 1200; time += 0.7) {
        const { x, z, presence } = seaKingAt(index, time, area, { stretch: home });
        if (presence > 0.02 && (x < area.west || x > area.east || z < area.north || z > area.south)) out++;
      }
    }
    expect(out).toBe(0);
  });

  it("moves enough to notice, and never jumps while it's visible", () => {
    for (const index of everyone) {
      for (const time of moments) {
        const now = seaKingAt(index, time, area);
        const later = seaKingAt(index, time + 0.5, area);
        if (now.presence < 0.05 || later.presence < 0.05) continue;
        const step = Math.hypot(later.x - now.x, later.z - now.z);
        expect(step).toBeGreaterThan(0.2);
        expect(step).toBeLessThan(55);
      }
    }
  });

  it("never lies across the area when it's too big to fit", () => {
    for (let index = 0; index < 30; index++) {
      for (let time = 0; time < 1200; time += 0.7) {
        const { length, heading } = seaKingAt(index, time, area);
        if (length < 200) continue;
        expect(Math.abs(Math.sin(heading)) * length).toBeLessThan((area.south - area.north) * 1.1);
      }
    }
  });

  it("points where it's going", () => {
    for (const index of everyone) {
      for (const time of moments) {
        const now = seaKingAt(index, time, area);
        const next = seaKingAt(index, time + 0.05, area);
        if (now.presence < 0.05 || next.presence < 0.05) continue;
        const going = Math.atan2(next.z - now.z, next.x - now.x);
        expect(Math.cos(going - now.heading)).toBeGreaterThan(0.9);
      }
    }
  });

  it("is hardly ever the same animal twice", () => {
    const seen = everyone.flatMap((index) => moments.map((time) => seaKingAt(index, time, area)));
    const animals = new Map(seen.map((king) => [king.length, king]));
    const lengths = [...animals.keys()];

    expect(animals.size).toBeGreaterThan(60);
    expect(new Set([...animals.values()].map(({ shape }) => shape)).size).toBe(SEA_KING_SHAPES.length);
    expect(Math.max(...lengths) / Math.min(...lengths)).toBeGreaterThan(3);
  });

  it("comes in very different speeds", () => {
    const speeds = everyone.flatMap((index) =>
      moments.flatMap((time) => {
        const now = seaKingAt(index, time, area);
        const next = seaKingAt(index, time + 0.1, area);
        return now.presence > 0.05 && next.length === now.length ? [Math.hypot(next.x - now.x, next.z - now.z) * 10] : [];
      }),
    ).sort((a, b) => a - b);

    expect(speeds[Math.floor(speeds.length * 0.9)] / speeds[Math.floor(speeds.length * 0.1)]).toBeGreaterThan(3);
  });

  it("comes and goes: each one is fully up at times, and gone at others", () => {
    for (const index of everyone) {
      const seen = moments.map((time) => seaKingAt(index, time, area).presence);
      expect(Math.max(...seen)).toBeGreaterThan(0.7);
      expect(Math.min(...seen)).toBe(0);
    }
  });

  it("always leaves somebody in sight, and never shows them all at once", () => {
    for (const time of moments) {
      const up = everyone.filter((index) => seaKingAt(index, time, area).presence > 0.3).length;
      expect(up).toBeGreaterThan(0);
    }
    const average = moments.reduce((sum, time) => sum + everyone.filter((i) => seaKingAt(i, time, area).presence > 0.3).length, 0) / moments.length;
    expect(average).toBeLessThan(everyone.length);
  });

  it("can be a rare sight: mostly empty water, now and then one of them, never a crowd", () => {
    const places = Array.from({ length: 13 }, (_, i) => i);
    const seen = Array.from({ length: 4000 }, (_, i) =>
      places.filter((index) => seaKingAt(index, i * 1.5, area, { odds: 0.05 }).presence > 0.1).length,
    );
    const empty = seen.filter((n) => n === 0).length / seen.length;

    expect(empty).toBeGreaterThan(0.55);
    expect(empty).toBeLessThan(0.9);
    expect(Math.max(...seen)).toBeLessThanOrEqual(4);
  });

  it("swims along a belt that runs north to south too", () => {
    const tall = { west: 0, east: 240, north: -1500, south: 1500 };
    const path = [0, 2, 4, 6].map((time) => seaKingAt(1, time, tall));
    const spread = (axis: "x" | "z") => Math.max(...path.map((king) => king[axis])) - Math.min(...path.map((king) => king[axis]));

    expect(spread("z")).toBeGreaterThan(spread("x"));
  });
});

describe("stretchOf", () => {
  it("covers the whole area, each one overlapping its neighbors", () => {
    const homes = everyone.map((index) => stretchOf(area, index, everyone.length));

    expect(homes[0].west).toBe(area.west);
    expect(homes.at(-1)?.east).toBe(area.east);
    homes.slice(1).forEach((home, i) => expect(home.west).toBeLessThan(homes[i].east));
    homes.forEach(({ north, south }) => expect([north, south]).toEqual([area.north, area.south]));
  });
});
