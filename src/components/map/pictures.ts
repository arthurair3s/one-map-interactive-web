import { drawMist, MIST_SIDE } from "./sea/drawMist";
import { drawPuffs, PUFF_SIDE } from "./sky/drawPuffs";

// No three.js in here: textures.worker.ts loads this file.

/** The pictures worked out in code, and the side of each in pixels. */
export const PICTURES = {
  puffs: { draw: () => drawPuffs(), side: PUFF_SIDE * 2 },
  mist: { draw: () => drawMist(), side: MIST_SIDE },
};

export type PictureName = keyof typeof PICTURES;
