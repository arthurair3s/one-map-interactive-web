import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawMist, MIST_SIDE } from "./drawMist";
import { mistTexture } from "./mistTexture";

describe("mist texture", () => {
  const side = 64;
  const pixels = drawMist(side);
  const at = (x: number, y: number, channel: number) => pixels[(y * side + x) * 4 + channel];

  it("fills two distinct, non-flat layers and leaves alpha solid", () => {
    expect(pixels).toHaveLength(side * side * 4);
    expect(drawMist(side)).toEqual(pixels);

    let [minR, maxR, minG, maxG, diff] = [255, 0, 255, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
      minR = Math.min(minR, pixels[i]);
      maxR = Math.max(maxR, pixels[i]);
      minG = Math.min(minG, pixels[i + 1]);
      maxG = Math.max(maxG, pixels[i + 1]);
      diff += Math.abs(pixels[i] - pixels[i + 1]);
      expect(pixels[i + 3]).toBe(255);
    }
    expect(maxR - minR).toBeGreaterThan(80);
    expect(maxG - minG).toBeGreaterThan(80);
    expect(diff / (side * side)).toBeGreaterThan(15);
  });

  it("wraps cleanly at the edges so repeated tiles have no seam", () => {
    let [seamX, innerX, seamY, innerY] = [0, 0, 0, 0];
    for (let i = 0; i < side; i++) {
      seamX += Math.abs(at(0, i, 0) - at(side - 1, i, 0));
      innerX += Math.abs(at(1, i, 0) - at(0, i, 0));
      seamY += Math.abs(at(i, 0, 0) - at(i, side - 1, 0));
      innerY += Math.abs(at(i, 1, 0) - at(i, 0, 0));
    }
    expect(seamX / side).toBeLessThan((innerX / side) * 1.5);
    expect(seamY / side).toBeLessThan((innerY / side) * 1.5);
  });

  it("draws the shared DataTexture once and sets it to repeat", () => {
    const texture = mistTexture();
    expect(mistTexture()).toBe(texture);
    expect(texture.image.width).toBe(MIST_SIDE);
    expect(texture.image.height).toBe(MIST_SIDE);
    expect(texture.wrapS).toBe(THREE.RepeatWrapping);
    expect(texture.wrapT).toBe(THREE.RepeatWrapping);
  });
});
