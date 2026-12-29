import * as THREE from "three";

/** Side of the picture, in pixels, and how many lumps of the largest layer fit in it before it repeats. */
export const MIST_SIDE = 256;
export const MIST_LUMPS = 8;

const roll = (x: number, y: number, own: number) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + own * 74.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Smooth noise that starts over after `period`: the picture has no seam. */
function noise(x: number, y: number, period: number, own: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const at = (a: number, b: number) => roll((i + a) % period, (j + b) % period, own);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * u;

  return top + (bottom - top) * v;
}

/** Banks of fog, four layers deep, two different ones in red and green: the green one bends the red. */
export function drawMist(side = MIST_SIDE) {
  const data = new Uint8Array(side * side * 4);

  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const at = (y * side + x) * 4;
      for (const own of [0, 1]) {
        let [sum, size, period] = [0, 0.5, MIST_LUMPS];
        for (let octave = 0; octave < 4; octave++) {
          sum += size * noise((x / side) * period, (y / side) * period, period, own * 9 + octave);
          size *= 0.5;
          period *= 2;
        }
        data[at + own] = Math.round(255 * sum);
      }
      data[at + 3] = 255;
    }
  }
  return data;
}

let shared: THREE.DataTexture | null = null;

/** Drawn once per visit, the first time something asks for it: reading a picture costs much less than working the noise out at every pixel. */
export function mistTexture() {
  if (shared) return shared;
  shared = new THREE.DataTexture(drawMist(), MIST_SIDE, MIST_SIDE);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.needsUpdate = true;
  return shared;
}
