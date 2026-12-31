"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { ISLAND_WORLD_RADIUS, IslandModel } from "@/components/map/IslandNode";
import { StoryArc } from "@/components/map/storyArc";
import { createRenderer, useNoWebGL } from "@/lib/webgl";

// Closer than the map's distant isometric camera, but the default still has to fit the
// *whole* island in frame — the user's explicit call, after the first version's default
// distance (2.2R) cropped it. Sits well inside [minDistance, maxDistance] on purpose, not
// pinned to either end, so scrolling in either direction does something from the start.
// LOOK_HEIGHT centers the orbit on the island's body (trees included), not its y=0 base,
// or the view tips oddly downward at the top of the drag range.
const DEFAULT_DISTANCE = ISLAND_WORLD_RADIUS * 3.2;
const MIN_DISTANCE = ISLAND_WORLD_RADIUS * 1.5;
const MAX_DISTANCE = ISLAND_WORLD_RADIUS * 5.5;
const LOOK_HEIGHT = ISLAND_WORLD_RADIUS * 0.35;

/**
 * Interactive close-up of the island's own model (design-system.md §3.7) — the exact
 * same IslandModel the map draws (GLB if the island has one, the procedural stand-in
 * otherwise), dropped into its own small scene so it can be dragged and zoomed
 * independently of the map underneath. A renderer with alpha + no `<color attach="background">`
 * keeps the canvas transparent, so the model reads as sitting directly in the modal, not
 * boxed into a separate panel.
 *
 * `maxPolarAngle` is capped at the horizon (Math.PI / 2): OrbitControls measures polar
 * angle from straight overhead, so 0 is top-down and Math.PI/2 is eye-level with the
 * orbit target — never lower than that, which is what keeps a reader from dragging
 * underneath and finding the flat, unmodeled underside of the island.
 */
export function IslandModelPreview({ modelUrl, activeArcOrder }: { modelUrl?: string | null; activeArcOrder: number | null }) {
  // The map underneath already says why. The rest of the page reads fine without it.
  if (useNoWebGL()) return null;

  return (
    <div className="h-80 w-full touch-none">
      <Canvas
        camera={{
          position: [0, DEFAULT_DISTANCE * 0.5, DEFAULT_DISTANCE],
          fov: 40,
          near: 1,
          far: 2000,
        }}
        gl={createRenderer}
      >
        <ambientLight intensity={1.6} color="#fff8e7" />
        <directionalLight position={[300, 500, 200]} intensity={1.9} color="#ffe8b0" />
        <directionalLight position={[-200, 300, -150]} intensity={0.5} color="#a0d8f0" />

        {/* No arc in the URL is the start of the journey, like on the map. */}
        <StoryArc value={activeArcOrder ?? 0}>
          <IslandModel modelUrl={modelUrl} fit />
        </StoryArc>

        <OrbitControls
          makeDefault
          target={[0, LOOK_HEIGHT, 0]}
          enablePan={false}
          minDistance={MIN_DISTANCE}
          maxDistance={MAX_DISTANCE}
          minPolarAngle={0}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>
    </div>
  );
}
