import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getBasicModelPath } from "@/lib/assets";
import { SCENERY } from "./scenery";

describe("scenery.json", () => {
  it("only points to models that are here, in both layers", () => {
    const paths = SCENERY.flatMap(({ modelPath }) => [modelPath, getBasicModelPath(modelPath)]);

    expect(paths.filter((file) => !existsSync(path.join("public", file)))).toEqual([]);
  });

  it("says what ground each one takes up", () => {
    for (const { slug, lands } of SCENERY) expect(lands.length, slug).toBeGreaterThan(0);
  });
});
