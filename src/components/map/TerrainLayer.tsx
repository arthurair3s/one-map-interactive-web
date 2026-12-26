"use client";

import type { WikiMapItem } from "@/types/wiki";
import { LayeredModel } from "./LayeredModel";
import { TERRAINS, visibleTerrains } from "./terrains";

/** The land under the islands. Scenery only: no label, no click — those belong to the
 *  places on top of it. Takes every island, not the search-filtered ones: typing in the
 *  search box shouldn't make the ground disappear. */
export function TerrainLayer({ islands, activeArcOrder }: { islands: WikiMapItem[]; activeArcOrder: number }) {
  return (
    <>
      {visibleTerrains(TERRAINS, islands, activeArcOrder).map((terrain) => (
        <group key={terrain.slug} position={terrain.position}>
          <LayeredModel path={terrain.modelPath} />
        </group>
      ))}
    </>
  );
}
