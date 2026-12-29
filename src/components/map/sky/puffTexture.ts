import * as THREE from "three";

/** Side of each of the four pictures, in pixels. On the map a lump takes some 60 on screen; in the modal, up to 200. */
const SIDE = 256;
/** What a slope of 1 is worth in the texture. */
export const SLOPE_RANGE = 0.16;

const fract = (value: number) => value - Math.floor(value);
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);

function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return top + (bottom - top) * v;
}

function layered(x: number, y: number) {
  let [sum, size] = [0, 0.5];
  for (let i = 0; i < 4; i++) {
    sum += size * noise(x, y);
    [x, y] = [(0.8 * x - 0.6 * y) * 2.03 + 17.7, (0.6 * x + 0.8 * y) * 2.03 + 17.7];
    size *= 0.5;
  }
  return sum;
}

/** How thick a lump is at a point, from -1 to 1 across the picture: nine round heaps that melt together. */
function thickness(x: number, y: number, own: number) {
  let heaps = 0;
  for (let i = 0; i < 9; i++) {
    const roll = hash(i, own);
    const angle = i * 2.4 + own * 1.7;
    const out = Math.sqrt(i / 9) * 0.46;
    const radius = 0.24 + 0.2 * roll;
    const away = (x - Math.cos(angle) * out) ** 2 + (y - Math.sin(angle) * out) ** 2;
    heaps += Math.exp((-away / (radius * radius)) * 2.6) * 0.7;
  }
  const edge = Math.min(1, Math.max(0, (Math.hypot(x, y) - 0.62) / 0.38));
  return 1 - Math.exp(-heaps * 1.3) + (layered(x * 3.4 + own * 13, y * 3.4 + own * 13) - 0.47) * 0.43 - edge * edge * (3 - 2 * edge) * 0.9;
}

/**
 * Four lumps of cloud, two by two. Red and green: which way the surface leans, to light it. Blue: how thick
 * it is. Worked out once, here, so that drawing one is just reading a picture: the clouds over the map that
 * work it out at every pixel cost more than all the rest of it (docs/performance.md, docs repo).
 */
export function drawPuffs(side = SIDE) {
  const data = new Uint8Array(4 * side * side * 4);
  const byte = (value: number) => Math.round(255 * Math.min(1, Math.max(0, value)));

  for (let own = 0; own < 4; own++) {
    const at = (i: number) => (i / (side - 1)) * 2 - 1;
    const height = Float32Array.from({ length: side * side }, (_, i) => thickness(at(i % side), at(Math.floor(i / side)), own + 1));
    const step = Math.max(1, Math.round(side / 100));
    const read = (x: number, y: number) => height[Math.min(side - 1, y) * side + Math.min(side - 1, x)];

    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const pixel = 4 * ((y + Math.floor(own / 2) * side) * side * 2 + x + (own % 2) * side);
        data[pixel] = byte(0.5 + (read(x, y) - read(x + step, y)) / SLOPE_RANGE / 2);
        data[pixel + 1] = byte(0.5 + (read(x, y) - read(x, y + step)) / SLOPE_RANGE / 2);
        data[pixel + 2] = byte(read(x, y));
        data[pixel + 3] = 255;
      }
    }
  }
  return data;
}

let shared: THREE.DataTexture | null = null;

export function puffTexture() {
  if (shared) return shared;

  shared = new THREE.DataTexture(drawPuffs(), SIDE * 2, SIDE * 2);
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.magFilter = THREE.LinearFilter;
  shared.generateMipmaps = true;
  shared.needsUpdate = true;
  return shared;
}
