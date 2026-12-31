"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import type { CameraHeading } from "@/hooks/useMapCamera";
import type { WikiMapItem } from "@/types/wiki";
import { DEPTH, skyHeight } from "./labelPlacement";
import { islandSpot, landSpot } from "./MapLabels";
import { modelLoading, needsDetail, type ModelPlace } from "./modelLoading";
import { SCENERY, type Scenery } from "./scenery";
import { STAGE } from "./stage";
import type { Terrain } from "./terrains";

/** How long the map has to be still, in milliseconds, before asking for details: moving it renders nothing. */
const STILL = 200;

/** All the ground of a piece of scenery, seen by the camera: one model, however many islets. */
function scenerySpot({ position: [x, y, z], lands }: Scenery): ModelPlace["spot"] {
  const edge = (pick: typeof Math.min, at: (land: Scenery["lands"][number]) => number) => pick(...lands.map(at));

  return {
    x,
    y: skyHeight(y),
    z,
    box: [
      edge(Math.min, (land) => land.x - land.width / 2) - x,
      edge(Math.max, (land) => land.x + land.width / 2) - x,
      (edge(Math.min, (land) => land.z - land.depth / 2) - z) * DEPTH,
      (edge(Math.max, (land) => land.z + land.depth / 2) - z) * DEPTH,
    ],
  };
}

/** Every model on the map, for modelLoading.ts. */
export function modelPlaces(islands: WikiMapItem[], terrains: Terrain[], knownTerrains: Terrain[], arcOrder: number): ModelPlace[] {
  return [
    ...STAGE.barriers.map(({ modelPath }) => ({ path: modelPath, known: true, spot: null })),
    ...terrains.map((terrain) => {
      const [x, y, z] = terrain.position;
      return { path: terrain.modelPath, known: knownTerrains.includes(terrain), spot: { x, y: skyHeight(y), z, box: landSpot(terrain).box } };
    }),
    ...islands.flatMap((island) => {
      const { modelUrl, firstAppearanceGlobalOrder, coordinates: { x, y, z } } = island;
      if (!modelUrl) return [];
      return { path: modelUrl, known: firstAppearanceGlobalOrder <= arcOrder, spot: { x, y: skyHeight(y), z, box: islandSpot(island).box } };
    }),
    ...SCENERY.map((scenery) => ({ path: scenery.modelPath, known: true, backdrop: true, spot: scenerySpot(scenery) })),
  ];
}

/**
 * Decides what the map downloads: tells modelLoading.ts what's on it, and asks for the detailed version of what
 * the camera is close to. It goes by where the camera is heading, so on a flight the details are on their way
 * before it lands. Draws nothing, and moving the map doesn't render it.
 */
export function DetailWatcher({ islands, terrains, knownTerrains, arcOrder, headingRef, hasRestoredTarget }: {
  islands: WikiMapItem[];
  terrains: Terrain[];
  knownTerrains: Terrain[];
  arcOrder: number;
  headingRef: RefObject<CameraHeading>;
  /** The map opens where the reader left it, and not on the whole route. */
  hasRestoredTarget: boolean;
}) {
  const get = useThree((state) => state.get);
  const places = useMemo(() => modelPlaces(islands, terrains, knownTerrains, arcOrder), [islands, terrains, knownTerrains, arcOrder]);

  useLayoutEffect(() => {
    const { width, height } = get().size;
    modelLoading.plan(places, hasRestoredTarget ? { target: headingRef.current.target, width, height } : null);
  }, [places, hasRestoredTarget, headingRef, get]);

  const heading = useRef<CameraHeading | null>(null);
  /** Whatever else the answer depends on, as of the last look. */
  const seen = useRef<unknown[]>([]);
  /** When to look next. */
  const due = useRef(Infinity);

  useFrame(({ size }) => {
    const now = performance.now();
    if (heading.current !== headingRef.current) {
      heading.current = headingRef.current;
      due.current = heading.current.flying ? now : now + STILL;
    }
    const [first, all] = [modelLoading.isWave1Settled(), modelLoading.isAllSettled()];
    const facts = [places, size, first, all];
    if (facts.some((fact, i) => fact !== seen.current[i])) {
      seen.current = facts;
      // If the map is moving, it'll look when it stops.
      if (due.current === Infinity) due.current = now;
    }
    if (now < due.current) return;
    due.current = Infinity;

    // Details never compete with the islands the reader is waiting for, except where they asked to go.
    const { target, flying } = heading.current;
    if (!first && !flying) return;
    const view = { target, width: size.width, height: size.height };
    modelLoading.ask(places.filter((place) => (place.spot ? needsDetail(place, view) : all)).map(({ path }) => path));
  });

  return null;
}
