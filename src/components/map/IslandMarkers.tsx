"use client";

import { Html } from "@react-three/drei";
import type { WikiMapItem } from "@/types/wiki";

// Real .glb models don't exist yet (assets are still a placeholder concern per
// frontend-planning.md §7) — spheres stand in for IslandInstances until they do.
export function IslandMarkers({ islands }: { islands: WikiMapItem[] }) {
  return (
    <>
      {islands.map((island) => (
        <group
          key={island.id}
          position={[island.coordinates.x, island.coordinates.y, island.coordinates.z]}
        >
          <mesh rotation={[0, island.rotationY, 0]} scale={island.scale}>
            <sphereGeometry args={[10, 24, 24]} />
            <meshStandardMaterial color="#e08a3e" />
          </mesh>
          <Html distanceFactor={80} position={[0, 16, 0]}>
            <div className="whitespace-nowrap rounded bg-black/70 px-2 py-1 text-xs text-white">
              {island.name}
            </div>
          </Html>
        </group>
      ))}
    </>
  );
}
