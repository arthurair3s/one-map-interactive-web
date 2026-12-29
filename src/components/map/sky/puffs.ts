import * as THREE from "three";

/** One round lump of an island's cloud, in the model's own units. */
export interface Puff {
  x: number;
  y: number;
  z: number;
  /** Half its width, and half its height. */
  radius: number;
  tall: number;
  /** From 0 (white) to 1 (burned: what's left of Birka). */
  dark: number;
}

/** How a lump is drawn: a picture that always faces the camera. */
export interface Sprite extends Puff {
  /** Which of the pictures (puffTexture.ts), and how much it's turned, in radians. */
  picture: number;
  turn: number;
  opacity: number;
}

/**
 * The model says where its clouds are with an object called "puffs": one triangle per lump, from its center
 * to its side and to its top (export.py, docs repo). To its left instead of its right, it's a burned one. The
 * corners may come in any order: compressing the file shuffles them. `place`: the matrix of the object, because
 * a compressed file also keeps positions in a scale of its own, and undoes it there.
 */
export function readPuffs({ attributes: { position }, index }: THREE.BufferGeometry, place = new THREE.Matrix4()): Puff[] {
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(place);

  return Array.from({ length: (index ?? position).count / 3 }, (_, i) => {
    const [top, ...rest] = [corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)].sort((a, b) => b.y - a.y);
    const [center, side] = rest.sort((a, b) => Math.abs(a.x - top.x) - Math.abs(b.x - top.x));

    return {
      x: center.x,
      y: center.y,
      z: center.z,
      radius: Math.abs(side.x - center.x),
      tall: top.y - center.y,
      dark: side.x < center.x ? 1 : 0,
    };
  });
}

/** Always the same number for the same lump: a cloud shouldn't change between visits. */
function dice(seed: number) {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

/** Smaller than this, a lump is only itself. */
const HEAPED = 9;
const HEAP = 4;

/** A cumulus is heaps on heaps: every lump gets smaller ones around its top. */
export function heapUp(puffs: Puff[]): Sprite[] {
  return puffs.flatMap((puff) => {
    const place = puff.x * 0.37 + puff.z * 0.73 + puff.y * 0.19;
    const roll = (n: number) => dice(place + n * 1.7);
    const look = (n: number) => ({ picture: Math.floor(roll(n) * 4), turn: (roll(n + 0.5) - 0.5) * 1.2 });
    const { x, y, z, radius, tall, dark } = puff;

    return [
      { ...puff, radius: radius * 1.42, tall: tall * 1.55, ...look(1), opacity: 1 },
      ...Array.from({ length: radius > HEAPED ? HEAP : 1 }, (_, i) => {
        const n = 10 + i * 10;
        const angle = roll(n) * Math.PI * 2;
        const out = radius * (0.45 + 0.5 * roll(n + 1));

        return {
          x: x + Math.cos(angle) * out,
          y: y + tall * (0.25 + 0.55 * roll(n + 2)),
          z: z + Math.sin(angle) * out,
          radius: radius * (0.55 + 0.4 * roll(n + 3)),
          tall: tall * (0.65 + 0.4 * roll(n + 4)),
          dark,
          ...look(n + 5),
          opacity: 0.95,
        };
      }),
    ];
  });
}

/** Positions in the list, from the farthest to the nearest along where the camera looks: transparent
 *  things only look right drawn in that order. */
export function farthestFirst(sprites: { x: number; y: number; z: number }[], look: { x: number; y: number; z: number }): number[] {
  const away = sprites.map(({ x, y, z }) => x * look.x + y * look.y + z * look.z);
  return away.map((_, i) => i).sort((a, b) => away[b] - away[a]);
}
