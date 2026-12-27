"use client";

import { useGLTF } from "@react-three/drei";
import { Suspense, useState, type ReactNode } from "react";
import { getAssetUrl, getBasicModelPath } from "@/lib/assets";
import { ModelErrorBoundary } from "./LayeredModel";
import type { Scenery } from "./scenery";
import { TerrainLayer } from "./TerrainLayer";

function AfterBasic({ path, children }: { path: string; children: ReactNode }) {
  useGLTF(getAssetUrl(getBasicModelPath(path)));
  return children;
}

/**
 * The lands nobody visits. They wait until every model in `after` has its basic layer on
 * screen: on a slow connection, the background shouldn't compete with the islands the reader
 * came for.
 */
export function SceneryLayer({ scenery, after }: { scenery: Scenery[]; after: string[] }) {
  // Only what was on the map at first: an island revealed later, still downloading, must not
  // take away scenery that's already there.
  const [first] = useState(after);
  const layer = <TerrainLayer terrains={scenery} />;

  return (
    <ModelErrorBoundary fallback={layer}>
      <Suspense fallback={null}>
        {first.reduceRight<ReactNode>(
          (inside, path) => (
            <AfterBasic key={path} path={path}>
              {inside}
            </AfterBasic>
          ),
          layer,
        )}
      </Suspense>
    </ModelErrorBoundary>
  );
}
