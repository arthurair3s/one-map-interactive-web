import { describe, expect, it } from "vitest";
import { arcToRead, resolveArcOrder } from "./arcs";

describe("resolveArcOrder", () => {
  const arcs = [{ globalOrder: 1 }, { globalOrder: 2 }];

  it("passes through null unchanged — no arc requested is not an error", () => {
    expect(resolveArcOrder(null, arcs)).toBeNull();
  });

  it("passes through a requested order that matches a known arc", () => {
    expect(resolveArcOrder(2, arcs)).toBe(2);
  });

  // The bug this guards against: a ?arc= from a stale bookmark/link — say, from before
  // a reseed dropped the arc count — must not be treated as "resolved" just because it's
  // a number. Passing it through as-is would leave a downstream arcId lookup unable to
  // ever match, permanently disabling its query (stuck on a loading spinner forever,
  // since a disabled query never reaches an error state on its own).
  it("treats a requested order that matches no arc as absent, not as itself", () => {
    expect(resolveArcOrder(6, arcs)).toBeNull();
  });

  it("treats an empty arc list as no match for any requested order", () => {
    expect(resolveArcOrder(1, [])).toBeNull();
  });
});

describe("arcToRead", () => {
  const arcs = [1, 2, 3].map((globalOrder) => ({ id: globalOrder * 10, globalOrder }));
  const from = (firstAppearanceGlobalOrder: number) => ({ firstAppearanceGlobalOrder });

  it("is the one in the URL, or the first the island is known in when that says nothing", () => {
    expect(arcToRead(arcs, 3, from(2))?.id).toBe(30);
    expect(arcToRead(arcs, null, from(2))?.id).toBe(20);
    expect(arcToRead(arcs, 99, from(2))?.id).toBe(20);
  });

  // Known from before the first arc: a bare link to one of them used to say there was no such island.
  it("is the first arc for a place off the route", () => {
    expect(arcToRead(arcs, null, from(0))?.id).toBe(10);
  });

  it("is none when there's no such island, or no arcs yet", () => {
    expect(arcToRead(arcs, null, undefined)).toBeNull();
    expect(arcToRead([], 1, from(1))).toBeNull();
  });
});
