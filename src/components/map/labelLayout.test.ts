import { describe, expect, it } from "vitest";
import { visibleLabels, type LabelBox, type LandLabel } from "./labelLayout";

const box = (id: string, x: number, z: number, width = 100, y = 0): LabelBox => ({ id, x, y, z, width, height: 24 });

// Dawn Island's real layout: three places close together on one land.
const dawn: LandLabel = {
  ...box("land:dawn", -18, 32, 180),
  landWidth: 190,
  places: [box("goa", -56, 5), box("colubo", -19, -1), box("foosha", 5, 7)],
};
const none = new Set<string>();

describe("visibleLabels", () => {
  it("names only the land from afar, and only its places up close", () => {
    const input = { lands: [dawn], islands: [], pinned: none };

    expect([...visibleLabels({ ...input, pixelsPerUnit: 1.5 })]).toEqual(["land:dawn"]);
    expect([...visibleLabels({ ...input, pixelsPerUnit: 6 })].sort()).toEqual(["colubo", "foosha", "goa"]);
  });

  it("keeps the land's name while its places would still run into each other", () => {
    // 190 * 4 = 760px of land, but colubo and foosha are only 96px apart.
    expect([...visibleLabels({ lands: [dawn], islands: [], pinned: none, pixelsPerUnit: 4 })]).toEqual(["land:dawn"]);
  });

  it("counts a place's height: a name up on a hill clears the ones on the shore", () => {
    const [goa, , foosha] = dawn.places;
    const hill = { ...dawn, places: [goa, box("colubo", -19, -1, 100, 12), foosha] };

    expect(visibleLabels({ lands: [hill], islands: [], pinned: none, pixelsPerUnit: 4 })).toContain("colubo");
  });

  it("never shows two names on top of each other, at any zoom", () => {
    const islands = [box("shells", 180, 81, 160), box("neighbor", 150, 80, 160)];

    for (let pixelsPerUnit = 0.2; pixelsPerUnit < 14; pixelsPerUnit += 0.1) {
      const shown = visibleLabels({ lands: [dawn], islands, pinned: new Set(["foosha"]), pixelsPerUnit });
      const boxes = [dawn, ...dawn.places, ...islands].filter((label) => shown.has(label.id));

      for (const a of boxes) {
        for (const b of boxes) {
          if (a.id >= b.id) continue;
          const apartX = Math.abs(a.x - b.x) * pixelsPerUnit >= (a.width + b.width) / 2;
          const apartY = Math.abs(a.z - b.z) * pixelsPerUnit * 0.8 + 1e-6 >= 24;
          expect(apartX || apartY, `${a.id} x ${b.id} at ${pixelsPerUnit}`).toBe(true);
        }
      }
    }
  });

  it("always shows the island the reader marked, even from afar", () => {
    expect(visibleLabels({ lands: [dawn], islands: [], pinned: new Set(["goa"]), pixelsPerUnit: 0.8 })).toContain("goa");
  });

  it("falls back to the land's name when none of its places are listed", () => {
    const empty = { ...dawn, places: [] };
    expect([...visibleLabels({ lands: [empty], islands: [], pinned: none, pixelsPerUnit: 6 })]).toEqual(["land:dawn"]);
  });
});
