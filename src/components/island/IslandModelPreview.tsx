"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { ISLAND_WORLD_RADIUS, IslandModel } from "@/components/map/IslandNode";

// A close-up camera, not the map's distant isometric one — the user's explicit call for
// this to read as "the model, right here in the modal", not a shrunken copy of the map
// tile. LOOK_HEIGHT centers the orbit on the island's body (trees included), not its
// y=0 base, or the view tips oddly downward at the top of the drag range.
const DISTANCE = ISLAND_WORLD_RADIUS * 2.2;
const LOOK_HEIGHT = ISLAND_WORLD_RADIUS * 0.35;

/**
 * Interactive close-up of the island's own model (design-system.md §3.7) — the exact
 * same IslandModel the map draws (GLB if the island has one, the procedural stand-in
 * otherwise), dropped into its own small scene so it can be dragged and zoomed
 * independently of the map underneath. `gl.alpha` + no `<color attach="background">`
 * keeps the canvas transparent, so the model reads as sitting directly in the modal, not
 * boxed into a separate panel.
 *
 * `maxPolarAngle` is capped at the horizon (Math.PI / 2): OrbitControls measures polar
 * angle from straight overhead, so 0 is top-down and Math.PI/2 is eye-level with the
 * orbit target — never lower than that, which is what keeps a reader from dragging
 * underneath and finding the flat, unmodeled underside of the island.
 */
export function IslandModelPreview({ modelUrl }: { modelUrl?: string | null }) {
  return (
    <div className="h-80 w-full touch-none">
      <Canvas
        camera={{ position: [0, DISTANCE * 0.5, DISTANCE], fov: 40, near: 1, far: 2000 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={1.6} color="#fff8e7" />
        <directionalLight position={[300, 500, 200]} intensity={1.9} color="#ffe8b0" />
        <directionalLight position={[-200, 300, -150]} intensity={0.5} color="#a0d8f0" />

        <IslandModel modelUrl={modelUrl} />

        <OrbitControls
          makeDefault
          target={[0, LOOK_HEIGHT, 0]}
          enablePan={false}
          minDistance={ISLAND_WORLD_RADIUS * 1.2}
          maxDistance={ISLAND_WORLD_RADIUS * 4}
          minPolarAngle={0}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>
    </div>
  );
}
