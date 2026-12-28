import { describe, expect, it } from "vitest";
import { SEA_KING_SHAPES, SPINE, seaKingAt, stretchOf, type SeaKingState } from "./seaKings";

const area = { west: -3000, east: 700, north: 1000, south: 1230 };
const moments = Array.from({ length: 600 }, (_, i) => i * 0.5);
const everyone = [0, 1, 2, 3, 4, 5, 6, 7];

describe("seaKingAt", () => {
  it("gives the same answer for the same moment", () => {
    expect(seaKingAt(2, 41.5, area)).toEqual(seaKingAt(2, 41.5, area));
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
      for (let time = 0; time < 1200; time += 2.3) {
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

describe("the body of a Sea King", () => {
  /** Everyone in plain sight at some point, and the same animal a moment later. */
  const pairs = (later: number) =>
    everyone.flatMap((index) =>
      moments.flatMap((time): [SeaKingState, SeaKingState][] => {
        const now = seaKingAt(index, time, area);
        const next = seaKingAt(index, time + later, area);
        return now.presence > 0.3 && next.presence > 0.3 && now.length === next.length ? [[now, next]] : [];
      }),
    );

  /** How far each point of the spine is from the straight line between nose and tail. */
  const bends = ({ spine }: SeaKingState) => {
    const [nose, tail] = [spine[0], spine[SPINE - 1]];
    const far = Math.hypot(tail.x - nose.x, tail.z - nose.z);
    return spine.map(({ x, z }) => ((tail.x - nose.x) * (z - nose.z) - (tail.z - nose.z) * (x - nose.x)) / far);
  };

  it("keeps its length, however it bends", () => {
    for (const [{ spine, length }] of pairs(0)) {
      const along = spine.slice(1).reduce((sum, { x, z }, i) => sum + Math.hypot(x - spine[i].x, z - spine[i].z), 0);
      expect(along / length).toBeGreaterThan(0.93);
      expect(along / length).toBeLessThan(1.2);
    }
  });

  it("is never still nor stiff: it bends, and bends differently a moment later", () => {
    const seen = pairs(1.5);
    const lively = seen.filter(([now, next]) => {
      const [before, after] = [bends(now), bends(next)];
      return Math.max(...before.map((bend, i) => Math.abs(bend - after[i]))) > now.length * 0.01;
    });
    expect(lively.length / seen.length).toBeGreaterThan(0.9);
  });

  it("sends the wave from the nose to the tail: the other way around, it would be swimming backwards", () => {
    // Slides the later body along the earlier one, and sees which way they match best.
    const drift = pairs(0.1).map(([now, next]) => {
      const [before, after] = [bends(now), bends(next)];
      const mismatch = (shift: number) =>
        before.slice(6, -6).reduce((sum, bend, i) => sum + (after[i + 6 + shift] - bend) ** 2, 0);
      return Math.sign(mismatch(-1) - mismatch(1));
    });
    expect(drift.filter((way) => way > 0).length / drift.length).toBeGreaterThan(0.75);
  });

  it("covers about half its length with each beat of the tail", () => {
    for (const index of everyone) {
      const strides = moments.flatMap((time) => {
        const [now, next] = [seaKingAt(index, time, area), seaKingAt(index, time + 0.1, area)];
        if (now.length !== next.length || now.presence < 0.05) return [];
        expect(next.stroke).toBeGreaterThan(now.stroke);
        return [[Math.hypot(next.x - now.x, next.z - now.z) / now.length, (next.stroke - now.stroke) / (2 * Math.PI)]];
      });
      const [far, beats] = [0, 1].map((n) => strides.reduce((sum, stride) => sum + stride[n], 0));
      expect(far / beats).toBeGreaterThan(0.35);
      expect(far / beats).toBeLessThan(0.75);
    }
  });

  it("comes up nose first, and goes down nose first", () => {
    let [up, down] = [0, 0];
    for (const index of everyone) {
      for (const time of moments) {
        const { spine, presence } = seaKingAt(index, time, area);
        const later = seaKingAt(index, time + 0.1, area).presence;
        if (presence < 0.2 || presence > 0.6 || later === presence) continue;
        const [nose, tail] = [spine[0].presence, spine[SPINE - 1].presence];
        if (later > presence) {
          expect(nose).toBeGreaterThan(tail);
          up++;
        } else {
          expect(nose).toBeLessThan(tail);
          down++;
        }
      }
    }
    expect(Math.min(up, down)).toBeGreaterThan(10);
  });

  it("stays inside the area while any part of it can be seen, even the fast ones", () => {
    let out = 0;
    for (let index = 0; index < 30; index++) {
      const home = stretchOf(area, index, 30);
      for (let time = 0; time < 600; time += 1.1) {
        for (const { x, z, presence } of seaKingAt(index, time, area, { stretch: home }).spine) {
          if (presence > 0.05 && (x < area.west || x > area.east || z < area.north || z > area.south)) out++;
        }
      }
    }
    expect(out).toBe(0);
  });

  it("is out of sight, nose to tail, when its turn ends and another takes its place", () => {
    let ends = 0;
    for (const index of everyone) {
      for (let time = 0; time < 600; time += 5) {
        const one = seaKingAt(index, time, area).length;
        if (seaKingAt(index, time + 5, area).length === one) continue;
        // Closes in on the moment one gives way to the other.
        let [last, first] = [time, time + 5];
        while (first - last > 0.01) {
          const middle = (first + last) / 2;
          if (seaKingAt(index, middle, area).length === one) last = middle;
          else first = middle;
        }
        ends++;
        for (const moment of [last, first]) {
          expect(Math.max(...seaKingAt(index, moment, area).spine.map(({ presence }) => presence))).toBeLessThan(0.01);
        }
      }
    }
    expect(ends).toBeGreaterThan(50);
  });

  it("turns around with a bend, not on the spot", () => {
    for (const index of everyone) {
      for (const time of moments) {
        const [now, next] = [seaKingAt(index, time, area), seaKingAt(index, time + 0.1, area)];
        if (now.length !== next.length || now.presence < 0.05) continue;
        const turned = Math.abs(Math.atan2(Math.sin(next.heading - now.heading), Math.cos(next.heading - now.heading)));
        const far = Math.hypot(next.x - now.x, next.z - now.z);
        if (turned > 0.02) expect(far / turned / now.length).toBeGreaterThan(0.2);
      }
    }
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
