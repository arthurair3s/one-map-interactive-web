"use client";

import { memo } from "react";
import type { WikiMapItem } from "@/types/wiki";
import { IslandNode } from "./IslandNode";
import { SCENERY } from "./scenery";
import { SceneryLayer } from "./SceneryLayer";
import { CloudCover } from "./sea/CloudCover";
import { LivingSea } from "./sea/LivingSea";
import { LowRes } from "./sea/LowRes";
import { SeaHoles } from "./sea/SeaHoles";
import { SeaTrain } from "./sea/SeaTrain";
import { PlaceEffects } from "./sea/PlaceEffects";
import { SpoilerClouds } from "./SpoilerClouds";
import type { CloudPatch } from "./spoilers";
import { STAGE } from "./stage";
import { StageEdges } from "./StageEdges";
import { StoryArc } from "./storyArc";
import { TerrainLayer } from "./TerrainLayer";
import type { Terrain } from "./terrains";

/** Pixels of cloud per CSS pixel. */
const CLOUD_SCALE = 0.75;

interface MapSceneProps {
  islands: WikiMapItem[];
  terrains: Terrain[];
  knownTerrains: Terrain[];
  patches: (CloudPatch & { covering: boolean })[];
  arcOrder: number;
  selectedId: number | null;
  onSelectIsland: (island: WikiMapItem) => void;
  onSelectLand: (terrain: Terrain) => void;
}

/**
 * Everything on the map but its names: sea, lands, islands and clouds. Memoized because it's hundreds of
 * components: it renders again when the arc or the marked island changes, and not at every letter typed
 * in the search. For that to hold, whatever it's given has to keep its identity between renders.
 */
export const MapScene = memo(function MapScene({ islands, terrains, knownTerrains, patches, arcOrder, selectedId, onSelectIsland, onSelectLand }: MapSceneProps) {
  return (
    <>
      <LivingSea />
      <StoryArc value={arcOrder}>
        <StageEdges stage={STAGE} />
        <SeaTrain />
        <SeaHoles />
        <PlaceEffects />
        <TerrainLayer terrains={terrains} selectable={knownTerrains} onSelect={onSelectLand} />
        <SceneryLayer
          scenery={SCENERY}
          after={[...terrains.map(({ modelPath }) => modelPath), ...islands.flatMap(({ modelUrl }) => modelUrl || [])]}
        />

        {islands.map((island) => {
          const known = island.firstAppearanceGlobalOrder <= arcOrder;

          return (
            <IslandNode
              key={island.id}
              position={[island.coordinates.x, island.coordinates.y, island.coordinates.z]}
              modelUrl={island.modelUrl}
              rotationY={island.rotationY}
              scale={island.scale}
              selected={known && selectedId === island.id}
              onTerrain={terrains.some((terrain) => terrain.places.includes(island.slug))}
              onSelect={known ? () => onSelectIsland(island) : undefined}
            />
          );
        })}
      </StoryArc>

      {/* All the clouds that lie flat over the map. They take more of the graphics card than the rest of the map together. */}
      <LowRes scale={CLOUD_SCALE} renderOrder={490}>
        <CloudCover {...STAGE.cover} />
        <SpoilerClouds patches={patches} />
      </LowRes>
    </>
  );
});
