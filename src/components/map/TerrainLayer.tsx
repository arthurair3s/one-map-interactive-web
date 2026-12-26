"use client";

import { LayeredModel } from "./LayeredModel";
import type { Terrain } from "./terrains";

/** The land under the islands. Scenery only: clicks belong to the places on top of it. */
export function TerrainLayer({ terrains }: { terrains: Terrain[] }) {
  return (
    <>
      {terrains.map((terrain) => (
        <group key={terrain.slug} position={terrain.position}>
          <LayeredModel path={terrain.modelPath} />
        </group>
      ))}
    </>
  );
}
