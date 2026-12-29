import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { farthestFirst, heapUp, readPuffs, type Puff } from "./puffs";
import { drawPuffs } from "./puffTexture";

/** What the export writes for a lump: from its center to its side and to its top. */
const mark = ({ x, y, z, radius, tall, dark }: Puff) => [
  [x, y, z],
  [x + (dark ? -radius : radius), y, z],
  [x, y + tall, z],
];

function marks(puffs: Puff[], order = [0, 1, 2]) {
  const geometry = new THREE.BufferGeometry();
  const corners = puffs.flatMap((puff) => order.map((i) => mark(puff)[i]));
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(corners.flat()), 3));
  return geometry;
}

const WHITE: Puff = { x: 10, y: -4, z: 30, radius: 12, tall: 7, dark: 0 };
const BURNED: Puff = { x: -5, y: 2, z: 0, radius: 6, tall: 9, dark: 1 };

describe("readPuffs", () => {
  it("reads each lump back, whatever order its corners come in", () => {
    for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0], [2, 1, 0]]) expect(readPuffs(marks([WHITE, BURNED], order))).toEqual([WHITE, BURNED]);
  });

  it("undoes the scale a compressed file keeps its positions in", () => {
    const small = marks([{ ...WHITE, x: 1, y: -0.4, z: 3, radius: 1.2, tall: 0.7 }]);
    const [puff] = readPuffs(small, new THREE.Matrix4().makeScale(10, 10, 10));

    expect(puff.radius).toBeCloseTo(12, 4);
    expect(puff.x).toBeCloseTo(10, 4);
  });
});

describe("heapUp", () => {
  it("heaps smaller lumps around the top of the big ones, the same every time", () => {
    const heap = heapUp([WHITE]);

    expect(heap).toHaveLength(5);
    expect(heapUp([WHITE])).toEqual(heap);
    for (const { y, radius, x, z } of heap.slice(1)) {
      expect(y).toBeGreaterThan(WHITE.y);
      expect(radius).toBeLessThan(WHITE.radius);
      expect(Math.hypot(x - WHITE.x, z - WHITE.z)).toBeLessThan(WHITE.radius);
    }
    expect(heapUp([BURNED])).toHaveLength(2);
  });
});

it("farthestFirst goes by how far along the view each one is", () => {
  const row = [{ x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: -20 }, { x: 0, y: 0, z: 1 }];

  expect(farthestFirst(row, { x: 0, y: 0, z: -1 })).toEqual([1, 2, 0]);
  expect(farthestFirst(row, { x: 0, y: 0, z: 1 })).toEqual([0, 2, 1]);
});

it("the pictures are thick in the middle and nothing at the edge, or the clouds would show their squares", () => {
  const side = 32;
  const data = drawPuffs(side);
  const thick = (x: number, y: number) => data[4 * (y * side * 2 + x) + 2] / 255;

  for (const [left, top] of [[0, 0], [side, 0], [0, side], [side, side]]) {
    expect(thick(left + side / 2, top + side / 2)).toBeGreaterThan(0.52);
    for (let i = 0; i < side; i++) {
      expect(thick(left + i, top)).toBeLessThan(0.16);
      expect(thick(left, top + i)).toBeLessThan(0.16);
    }
  }
});
