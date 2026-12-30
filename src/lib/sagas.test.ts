import { describe, expect, it } from "vitest";
import type { WikiArc } from "@/types/wiki";
import { groupSagas, sagaIndexForArc } from "./sagas";

function arc(
  id: number,
  globalOrder: number,
  sagaId: number,
  sagaOrder: number,
  sagaName: string,
  sagaSlug: string,
): WikiArc {
  return {
    id,
    name: `Arc ${id}`,
    slug: `arc-${id}`,
    order: id,
    globalOrder,
    sagaId,
    sagaName,
    sagaSlug,
    sagaOrder,
  };
}

describe("groupSagas", () => {
  it("returns an empty list when given no arcs", () => {
    expect(groupSagas([])).toEqual([]);
  });

  it("groups multi-arc sagas, single-arc sagas, and sparse global orders sorted by sagaOrder", () => {
    const arcs = [
      // Deliberately out of order
      arc(23, 23, 6, 6, "Summit War", "summit-war"),
      arc(19, 19, 6, 6, "Summit War", "summit-war"),
      arc(18, 18, 5, 5, "Thriller Bark", "thriller-bark"),
      arc(6, 6, 1, 1, "East Blue", "east-blue"),
      arc(1, 1, 1, 1, "East Blue", "east-blue"),
      arc(3, 3, 1, 1, "East Blue", "east-blue"),
    ];

    expect(groupSagas(arcs)).toEqual([
      { id: 1, name: "East Blue", slug: "east-blue", order: 1, startGlobalOrder: 1, endGlobalOrder: 6 },
      { id: 5, name: "Thriller Bark", slug: "thriller-bark", order: 5, startGlobalOrder: 18, endGlobalOrder: 18 },
      { id: 6, name: "Summit War", slug: "summit-war", order: 6, startGlobalOrder: 19, endGlobalOrder: 23 },
    ]);
  });
});

describe("sagaIndexForArc", () => {
  const sagas = [
    { id: 1, name: "East Blue", slug: "east-blue", order: 1, startGlobalOrder: 1, endGlobalOrder: 6 },
    { id: 2, name: "Alabasta", slug: "alabasta", order: 2, startGlobalOrder: 7, endGlobalOrder: 11 },
    { id: 6, name: "Summit War", slug: "summit-war", order: 6, startGlobalOrder: 19, endGlobalOrder: 23 },
  ];

  it("returns -1 when there are no sagas", () => {
    expect(sagaIndexForArc([], 1)).toBe(-1);
  });

  it("matches start, middle, end, and unseeded gap values inside a saga", () => {
    expect(sagaIndexForArc(sagas, 1)).toBe(0);
    expect(sagaIndexForArc(sagas, 3)).toBe(0);
    expect(sagaIndexForArc(sagas, 6)).toBe(0);
    expect(sagaIndexForArc(sagas, 7)).toBe(1);
    expect(sagaIndexForArc(sagas, 11)).toBe(1);
    expect(sagaIndexForArc(sagas, 20)).toBe(2);
  });

  it("clamps values outside saga bounds and between sagas", () => {
    expect(sagaIndexForArc(sagas, 0)).toBe(0);
    expect(sagaIndexForArc(sagas, 15)).toBe(1);
    expect(sagaIndexForArc(sagas, 99)).toBe(2);
  });
});
