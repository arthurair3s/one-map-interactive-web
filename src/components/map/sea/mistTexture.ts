import * as THREE from "three";
import { drawnTexture } from "../drawnTexture";

let shared: THREE.DataTexture | null = null;

/** Drawn once per visit, the first time something asks for it: reading a picture costs much less than working the noise
 *  out at every pixel. While it's being drawn there's no fog, and the Tarai Current is plain dark water: red at 0 is
 *  no bank and no foam, and green in its middle bends nothing. */
export function mistTexture() {
  if (shared) return shared;

  shared = drawnTexture("mist", [0, 120, 0, 255]);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  return shared;
}
