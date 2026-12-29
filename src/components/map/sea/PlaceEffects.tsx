"use client";

import type { BubbleField } from "./bubbleField";
import { Bubbles } from "./Bubbles";
import { SeaMist, type Mist } from "./SeaMist";

/** The Florian Triangle: a stretch of sea always in the fog, with Thriller Bark standing in the middle of it. */
export const FLORIAN_MIST: Mist = {
  x: 6460, z: 1905, width: 760, depth: 680, bank: 135, light: "#cfd6e6", shade: "#6f7fa6",
  layers: [{ y: 2, dense: 0.8 }, { y: 12, dense: 0.5 }, { y: 26, dense: 0.34 }],
};

/** The resin that the roots of Sabaody breathe out, all day long. */
export const SABAODY_BUBBLES: BubbleField = {
  x: 7245, y: 6, z: 1885, width: 440, depth: 380, top: 180, count: 46, radius: [3.5, 16], seconds: [30, 60],
};

/** What moves over a single place of the map, and isn't in its model. */
export function PlaceEffects() {
  return (
    <>
      <SeaMist {...FLORIAN_MIST} />
      <Bubbles {...SABAODY_BUBBLES} />
    </>
  );
}
