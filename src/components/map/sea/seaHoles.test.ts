import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEA_HOLES, SEA_HOLES_GLSL } from "./seaHoles";

describe("holes in the sea", () => {
  it("go into the shaders as numbers they can read", () => {
    for (const { x, z, width, depth } of SEA_HOLES) {
      for (const number of [x, z, width, depth]) expect(SEA_HOLES_GLSL).toContain(number.toFixed(2));
    }
  });

  it("are left out by everything that lies on the water around an island", () => {
    // Otherwise the sea, or its waves, would close over the hole.
    for (const file of ["LivingSea.tsx", "Shoreline.tsx"]) {
      expect(readFileSync(`src/components/map/sea/${file}`, "utf8")).toMatch(/overHole\(vWorld\)\) discard/);
    }
  });
});
