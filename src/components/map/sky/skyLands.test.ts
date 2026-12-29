import { describe, expect, it } from "vitest";
import { MIN_HEIGHT } from "@/hooks/useMapCamera";
import type { WikiMapItem } from "@/types/wiki";
import { TERRAINS } from "../terrains";
import { keepAbove, skyLands, type SkyLand } from "./skyLands";

const LAND: SkyLand = { x: 1000, y: 200, z: 500, width: 400, depth: 300 };
/** Where the camera has to be aimed, at sea level, to have the land in the middle of the screen. */
const OVER = { x: 1000, z: 500 - 200 * 0.75 };

describe("keepAbove", () => {
  it("stops over the ground of a land in the sky, and not at the sea under it", () => {
    expect(keepAbove({ ...OVER, height: 90 }, [LAND]).height).toBe(200 + MIN_HEIGHT);
    expect(keepAbove({ ...OVER, height: 900 }, [LAND]).height).toBe(900);
  });

  it("lets the camera come down little by little once it's past the edge", () => {
    const at = (x: number) => keepAbove({ x, z: OVER.z, height: 90 }, [LAND]).height;

    expect(at(1200)).toBe(290);
    expect(at(1300)).toBe(190);
    expect(at(1600)).toBe(90);
  });

  it("changes nothing with no land up there", () => {
    expect(keepAbove({ x: 5, z: 6, height: 90 }, [])).toEqual({ x: 5, z: 6, height: 90 });
  });
});

it("skyLands takes the lands and the islands that are up in the sky, and not a village on a hill", () => {
  const island = (slug: string, y: number) => ({ slug, coordinates: { x: 1, y, z: 2 }, scale: 2 }) as WikiMapItem;
  const lands = skyLands(TERRAINS, [island("birka", 130), island("mt-colubo", 25.8), island("shandora", 220), island("jaya", 0)], 30);

  expect(lands.map(({ y }) => y)).toEqual([220, 130]);
  expect(lands[1]).toEqual({ x: 1, y: 130, z: 2, width: 120, depth: 120 });
});
