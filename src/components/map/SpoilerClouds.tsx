"use client";

import { SoftClouds } from "./sea/SoftClouds";
import type { CloudPatch } from "./spoilers";

/** What stands on the ground sticks out towards the top of the screen, because the camera leans
 *  back: the clouds reach a bit further that way. In world units. */
const HEADROOM = 6;

/** Soft clouds over what the story hasn't told yet (spoilers.ts). The wind takes them when the timeline
 *  gets there, and brings them back when it goes back. No name and no click: there's just weather there. */
export function SpoilerClouds({ patches }: { patches: (CloudPatch & { covering: boolean })[] }) {
  return (
    <>
      {patches.map(({ id, x, y, z, width, depth, covering }) => (
        <SoftClouds key={id} area={{ x, y, z: z - HEADROOM / 4, width, depth: depth + HEADROOM }} covering={covering} />
      ))}
    </>
  );
}
