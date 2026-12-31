"use client";

import type { BubbleField } from "./bubbleField";
import { Bubbles } from "./Bubbles";
import type { GateCurrent } from "./gateCurrent";
import { SeaMist, type Mist } from "./SeaMist";
import { TaraiCurrent } from "./TaraiCurrent";

/** The Florian Triangle: a stretch of sea always in the fog, with Thriller Bark standing in the middle of it. */
export const FLORIAN_MIST: Mist = {
  x: 6460, z: 1905, width: 760, depth: 680, bank: 135, light: "#6f5d94", shade: "#261a3f",
  layers: [{ y: 3, dense: 0.85 }, { y: 20, dense: 0.48 }],
};

/** The resin that the roots of Sabaody breathe out, all day long. */
export const SABAODY_BUBBLES: BubbleField = {
  x: 7245, y: 6, z: 1885, width: 440, depth: 380, top: 180, count: 46, radius: [3.5, 16], seconds: [30, 60],
};

/** The Tarai Current: Impel Down, Marineford, Enies Lobby, and back, counterclockwise from above, like the chart in the anime.
 *  The gates stand where the models have them (summit-war.py). The whirls are uneven on purpose. */
export const TARAI: GateCurrent = {
  middle: [6760, 2762],
  gates: [[6760, 3064], [6972, 2630], [6443, 2647]],
  eddies: [[6905, 2935, 44], [6800, 2560, 46], [6625, 2566, 30], [6540, 2905, 48]],
};

/** What moves over a single place of the map, and isn't in its model. */
export function PlaceEffects() {
  return (
    <>
      <SeaMist {...FLORIAN_MIST} />
      <Bubbles {...SABAODY_BUBBLES} />
      <TaraiCurrent {...TARAI} />
    </>
  );
}
