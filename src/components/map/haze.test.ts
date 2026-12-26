import { describe, expect, it } from "vitest";
import { hazeRange } from "./haze";
import { CAMERA_DISTANCE } from "./IsometricCamera";

describe("hazeRange", () => {
  it("never reaches what the camera is looking at, however far it zooms out", () => {
    for (const height of [90, 600, 1200, 2400]) {
      expect(hazeRange(height).near).toBeGreaterThan(height * CAMERA_DISTANCE);
    }
  });

  it("keeps the same look up close, where the camera distance barely matters", () => {
    expect(hazeRange(90)).toEqual(hazeRange(300));
  });

  it("always leaves room between where it starts and where it's complete", () => {
    for (const height of [90, 900, 2400]) {
      const { near, far } = hazeRange(height);
      expect(far).toBeGreaterThan(near * 1.5);
    }
  });
});
