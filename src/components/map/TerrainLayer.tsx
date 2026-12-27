"use client";

import { LayeredModel } from "./LayeredModel";
import type { Terrain } from "./terrains";

/** The land under the islands. Nothing to click: that belongs to the places on top of it. */
export function TerrainLayer({ terrains }: { terrains: Pick<Terrain, "slug" | "modelPath" | "position">[] }) {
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
