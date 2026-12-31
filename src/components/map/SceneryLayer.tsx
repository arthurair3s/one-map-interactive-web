"use client";

import { useWave1Settled } from "./modelLoading";
import type { Scenery } from "./scenery";
import { TerrainLayer } from "./TerrainLayer";

/**
 * The lands nobody visits. They wait for the first wave (modelLoading.ts), whether its models came or
 * failed: on a slow connection, the background shouldn't compete with the islands the reader came for.
 */
export function SceneryLayer({ scenery }: { scenery: Scenery[] }) {
  return useWave1Settled() ? <TerrainLayer terrains={scenery} /> : null;
}
