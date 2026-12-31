import * as THREE from "three";
import { drawnTexture } from "../drawnTexture";

let shared: THREE.DataTexture | null = null;

/** The four lumps of drawPuffs.ts. While they're being drawn, no thickness at all: the clouds aren't there yet. */
export function puffTexture() {
  if (shared) return shared;

  shared = drawnTexture("puffs", [128, 128, 0, 255]);
  return shared;
}
