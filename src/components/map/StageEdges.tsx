"use client";

import { CloudRing } from "./CloudRing";
import { CalmBelt } from "./sea/CalmBelt";
import type { Stage } from "./stage";
import { TerrainLayer } from "./TerrainLayer";

/** What closes a stage in, put together from its description (stage.ts). No clicks. The clouds over the
 *  seas next to it are drawn apart, with the rest of the weather (MapScene). */
export function StageEdges({ stage }: { stage: Stage }) {
  return (
    <>
      {stage.calmBelts.map((area, i) => (
        <CalmBelt key={i} area={area} seed={i} />
      ))}
      <TerrainLayer terrains={stage.barriers} />
      {stage.cloudRings.map((ring, i) => (
        <CloudRing key={i} {...ring} />
      ))}
    </>
  );
}
