"use client";

import { CloudRing } from "./CloudRing";
import { CalmBelt } from "./sea/CalmBelt";
import { CloudCover } from "./sea/CloudCover";
import type { Stage } from "./stage";
import { TerrainLayer } from "./TerrainLayer";

/** What closes a stage in, put together from its description (stage.ts). No clicks. */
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
      <CloudCover {...stage.cover} />
    </>
  );
}
