import * as THREE from "three";
import { PICTURES, type PictureName } from "./pictures";

/**
 * A texture worked out in code, away from the main thread: it takes long enough to be felt on a phone. It can be used
 * right away, as a single pixel (`meanwhile`), and becomes the picture when that's ready. Without workers, or if
 * this one fails, it's drawn here.
 */
export function drawnTexture(name: PictureName, meanwhile: [number, number, number, number]) {
  const { draw, side } = PICTURES[name];
  const texture = new THREE.DataTexture(new Uint8Array(meanwhile), 1, 1);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const show = (data: Uint8Array) => {
    // The graphics card keeps the size a texture was born with: without this, the picture wouldn't fit in the one pixel.
    texture.dispose();
    texture.image = { data, width: side, height: side };
    texture.needsUpdate = true;
  };

  let worker: Worker;
  try {
    worker = new Worker(new URL("./textures.worker.ts", import.meta.url), { type: "module" });
  } catch {
    show(draw());
    return texture;
  }

  const finish = (data: Uint8Array) => {
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
    show(data);
  };
  worker.onmessage = ({ data }: MessageEvent<Uint8Array>) => finish(data);
  worker.onerror = worker.onmessageerror = () => finish(draw());
  worker.postMessage(name);
  return texture;
}
