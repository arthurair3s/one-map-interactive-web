import { describe, expect, it } from "vitest";
import { SCENERY } from "./scenery";
import { STAGE } from "./stage";
import { BELOW, layoutLabels, type Footprint, type LabelBox, type LandLabel, type Placement } from "./labelLayout";

const box = (id: string, x: number, z: number, width = 100, y = 0): LabelBox => ({ id, x, y, z, width, height: 24 });

// Dawn Island's real layout: three places close together on one land.
const dawn: LandLabel = {
  ...box("land:dawn", -18, 32, 180),
  landWidth: 190,
  places: [box("goa", -56, 5), box("colubo", -19, -1), box("foosha", 5, 7)],
};
const none = new Set<string>();

/** An island that is its own land: 40 units across, its name free to change sides. */
const island = (id: string, x: number, z: number, width = 100): LabelBox => ({ ...box(id, x, z + 24, width), zAbove: z - 24 });
const ground = (id: string, x: number, z: number, size = 40): Footprint => ({ id, x, y: 0, z, width: size, depth: size });

const visible = (input: Omit<Parameters<typeof layoutLabels>[0], "footprints">) => [
  ...layoutLabels({ ...input, footprints: [] }).keys(),
];

describe("layoutLabels: which names show", () => {
  it("names only the land from afar, and only its places up close", () => {
    const input = { lands: [dawn], islands: [], pinned: none };

    expect(visible({ ...input, pixelsPerUnit: 1.5 })).toEqual(["land:dawn"]);
    expect(visible({ ...input, pixelsPerUnit: 6 }).sort()).toEqual(["colubo", "foosha", "goa"]);
  });

  it("keeps the land's name while its places would still run into each other", () => {
    // 190 * 4 = 760px of land, but colubo and foosha are only 96px apart.
    expect(visible({ lands: [dawn], islands: [], pinned: none, pixelsPerUnit: 4 })).toEqual(["land:dawn"]);
  });

  it("counts a place's height: a name up on a hill clears the ones on the shore", () => {
    const [goa, , foosha] = dawn.places;
    const hill = { ...dawn, places: [goa, box("colubo", -19, -1, 100, 12), foosha] };

    expect(visible({ lands: [hill], islands: [], pinned: none, pixelsPerUnit: 4 })).toContain("colubo");
  });

  it("always shows the island the reader marked, even from afar", () => {
    expect(visible({ lands: [dawn], islands: [], pinned: new Set(["goa"]), pixelsPerUnit: 0.8 })).toContain("goa");
  });

  it("falls back to the land's name when none of its places are listed", () => {
    expect(visible({ lands: [{ ...dawn, places: [] }], islands: [], pinned: none, pixelsPerUnit: 6 })).toEqual([
      "land:dawn",
    ]);
  });
});

describe("layoutLabels: where names go", () => {
  const place = (label: LabelBox, footprints: Footprint[], pixelsPerUnit = 1, pinned = none) =>
    layoutLabels({ lands: [], islands: [label], footprints, pinned, pixelsPerUnit }).get(label.id);

  it("stays under its island whenever nothing is there", () => {
    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), ground("far", 300, 0)])).toEqual(BELOW);
  });

  it("slides sideways, away from an island it would cover", () => {
    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), ground("right", 60, 40)])).toEqual({ shift: -0.5, above: false });
    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), ground("left", -60, 40)])).toEqual({ shift: 0.5, above: false });
  });

  it("slides no more than it needs to", () => {
    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), ground("right", 75, 40)])).toEqual({ shift: -0.25, above: false });
  });

  it("goes above when there's an island right below", () => {
    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), ground("below", 0, 45)])).toEqual({ shift: 0, above: true });
  });

  it("goes back under its island once the zoom makes room", () => {
    const footprints = [ground("goat", 0, 0), ground("below", 0, 90)];

    expect(place(island("goat", 0, 0), footprints, 0.5)?.above).toBe(true);
    expect(place(island("goat", 0, 0), footprints, 3)).toEqual(BELOW);
  });

  it("hides an island's name rather than cover its neighbors, unless the reader asked for it", () => {
    const around = [ground("goat", 0, 0), ground("north", 0, -50, 300), ground("south", 0, 50, 300)].map((area) =>
      area.id === "goat" ? area : { ...area, depth: 40 },
    );

    expect(place(island("goat", 0, 0), around)).toBeUndefined();
    expect(place(island("goat", 0, 0), around, 1, new Set(["goat"]))).toBeDefined();
  });

  it("never drops a land's name: with nowhere free, it goes where it hides the least", () => {
    const land: LandLabel = { ...island("land", 0, 0), landWidth: 40, places: [] };
    const footprints = [ground("land", 0, 0), { ...ground("south", 0, 45), width: 300 }, { ...ground("north", 0, -60, 20), width: 300 }];
    const layout = layoutLabels({ lands: [land], islands: [], footprints, pinned: none, pixelsPerUnit: 1 });

    expect(layout.get("land")?.above).toBe(true);
  });

  it("hangs over open sea rather than over scenery, when it can", () => {
    const south = { ...ground("scenery", 0, 45), nameless: true };

    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), south])).not.toEqual(BELOW);
  });

  it("doesn't move for scenery too small to make out at that zoom", () => {
    const speck = { ...ground("scenery", 0, 45, 4), nameless: true };

    expect(place(island("goat", 0, 0), [ground("goat", 0, 0), speck])).toEqual(BELOW);
  });

  it("never hides a name because of scenery, nor moves it onto somebody else's island", () => {
    const around = [{ ...ground("scenery", 0, 0, 900), nameless: true }];
    expect(place(island("goat", 0, 0), around)).toEqual(BELOW);

    const south = [{ ...ground("scenery", 0, 45, 300), nameless: true }, { ...ground("north", 0, -60, 20), width: 300 }];
    expect(place(island("goat", 0, 0), south)?.above).toBe(false);
  });

  it("lets a place on a land slide off an islet, but never above it nor into its neighbors", () => {
    const land = ground("land:dawn", -18, -45, 190);
    const layout = (footprints: Footprint[]) =>
      layoutLabels({ lands: [dawn], islands: [], footprints, pinned: none, pixelsPerUnit: 6 });

    expect([...layout([land]).values()]).toEqual([BELOW, BELOW, BELOW]);

    const islet = layout([land, ground("islet", 25, 12, 20)]);
    expect(islet.get("foosha")?.shift).toBeLessThan(0);
    expect(islet.size).toBe(3);

    const crowded = layout([land, ground("islet", -40, 8, 60)]);
    expect([...crowded.keys()].sort()).toEqual(["colubo", "foosha", "goa"]);
    expect([...crowded.values()].some(({ above }) => above)).toBe(false);
  });
});

/** The real map up to Syrup Village. It used to go wrong here: Goat Island, the Island of
 *  Rare Animals and Dawn Island's islet disappeared under the names of the lands around. */
describe("layoutLabels: the real map", () => {
  const RADIUS = 30;
  const alone = [
    { id: "shells-town", x: -256.2, z: -153.1, scale: 0.779, width: 197 },
    { id: "goat-island", x: -166.4, z: -126.3, scale: 0.575, width: 150 },
    { id: "rare-animals", x: -990, z: 201.7, scale: 0.75, width: 246 },
    { id: "syrup-village", x: -1384.9, z: 196.9, scale: 1.621, width: 124 },
  ];
  const islands = alone.map(({ id, x, z, scale, width }): LabelBox => {
    const reach = RADIUS * scale * 1.22;
    return { id, x, y: 0, z: z + reach, zAbove: z - reach, width, height: 47 };
  });
  const lands: LandLabel[] = [
    { id: "dawn", x: -30, y: 0, z: 34, zAbove: -119.6, width: 316, height: 74, landWidth: 189.5, places: [] },
    { id: "organ", x: -886, y: 0, z: 148, zAbove: 43.2, width: 210, height: 74, landWidth: 151.2, places: [] },
  ];
  const footprints: Footprint[] = [
    { id: "dawn", x: -18.6, y: 0, z: -45, width: 189.5, depth: 149.2 },
    { id: "dawn-islet", x: 24.6, y: 0, z: 19.8, width: 25.8, depth: 17.5 },
    { id: "organ", x: -896.4, y: 0, z: 92.8, width: 151.2, depth: 99.3 },
    ...alone.map(({ id, x, z, scale }) => ({ id, x, y: 0, z, width: 60 * scale, depth: 51 * scale })),
  ];
  const labels = [...lands, ...islands];

  // The camera's whole zoom range, on a laptop screen.
  const zooms = Array.from({ length: 60 }, (_, i) => 9 * 0.94 ** i);

  function edges(label: LabelBox, { shift, above }: Placement, pixelsPerUnit: number) {
    const left = label.x * pixelsPerUnit + (shift - 0.5) * label.width;
    const edge = (above ? label.zAbove! : label.z) * 0.8 * pixelsPerUnit;
    const top = above ? edge - label.height : edge;
    return { left, right: left + label.width, top, bottom: top + label.height };
  }

  const apart = (a: ReturnType<typeof edges>, b: ReturnType<typeof edges>) =>
    a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

  it("never puts a name on top of another name or of somebody else's island", () => {
    for (const pixelsPerUnit of zooms) {
      const layout = layoutLabels({ lands, islands, footprints, pinned: none, pixelsPerUnit });
      const names = labels.filter(({ id }) => layout.has(id)).map((label) => ({ id: label.id, ...edges(label, layout.get(label.id)!, pixelsPerUnit) }));

      for (const name of names) {
        for (const other of names) {
          if (name.id < other.id) expect(apart(name, other), `${name.id} x ${other.id} at ${pixelsPerUnit}`).toBe(true);
        }
        for (const { id, x, z, width, depth } of footprints) {
          if (id === name.id) continue;
          const area = {
            left: (x - width / 2) * pixelsPerUnit,
            right: (x + width / 2) * pixelsPerUnit,
            top: (z - depth / 2) * 0.8 * pixelsPerUnit,
            bottom: (z + depth / 2) * 0.8 * pixelsPerUnit,
          };
          expect(apart(name, area), `${name.id} over ${id} at ${pixelsPerUnit}`).toBe(true);
        }
      }
    }
  });

  it("shows the same names with the scenery around them", () => {
    const scenery = SCENERY.flatMap(({ slug, lands }) => lands.map((land, i) => ({ id: `${slug}:${i}`, y: 0, ...land, nameless: true })));

    for (const pixelsPerUnit of zooms) {
      const names = (ground: Footprint[]) => layoutLabels({ lands, islands, footprints: ground, pinned: none, pixelsPerUnit }).size;
      expect(names([...footprints, ...scenery]), `at ${pixelsPerUnit}`).toBeGreaterThanOrEqual(names(footprints));
    }
  });

  it("always names both lands", () => {
    for (const pixelsPerUnit of zooms) {
      const layout = layoutLabels({ lands, islands, footprints, pinned: none, pixelsPerUnit });
      expect([layout.has("dawn"), layout.has("organ")]).toEqual([true, true]);
    }
  });
});

describe("names on the edges of the stage", () => {
  it("always shows every one of them, at any zoom", () => {
    const lands = STAGE.landmarks.map(({ slug, x, z, zAbove, width }) => ({
      id: slug, x, y: 0, z, zAbove, width: 260, height: 40, landWidth: width, places: [],
    }));

    for (const pixelsPerUnit of [0.28, 0.35, 0.5, 1, 2, 5]) {
      const layout = layoutLabels({ lands, islands: [], footprints: [], pinned: new Set(), pixelsPerUnit });
      expect(layout.size, `at ${pixelsPerUnit}`).toBe(lands.length);
    }
  });
});
