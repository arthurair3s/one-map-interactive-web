"use client";

import { isDrag } from "./IslandNode";
import { LayeredModel } from "./LayeredModel";
import type { Terrain } from "./terrains";

type Land = Pick<Terrain, "slug" | "modelPath" | "position">;

/** The land under the islands. The places on top of it, and their names, come first: a click only
 *  counts as one on the land when it hits none of them. */
export function TerrainLayer<T extends Land>({ terrains, selectable = [], onSelect }: {
  terrains: T[];
  /** The ones the reader has been to: the rest is under clouds, with nothing to click. */
  selectable?: T[];
  onSelect?: (terrain: T) => void;
}) {
  return (
    <>
      {terrains.map((terrain) => (
        <group
          key={terrain.slug}
          position={terrain.position}
          onClick={
            selectable.includes(terrain)
              ? (event) => {
                  if (event.intersections.some(({ eventObject: { userData } }) => userData.label || userData.place)) return;
                  event.stopPropagation();
                  if (!isDrag(event)) onSelect?.(terrain);
                }
              : undefined
          }
        >
          <LayeredModel path={terrain.modelPath} />
        </group>
      ))}
    </>
  );
}
