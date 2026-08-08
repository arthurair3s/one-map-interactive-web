"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useWikiMap } from "@/hooks/useWikiMap";
import { IslandMarkers } from "@/components/map/IslandMarkers";

export function MapCanvas() {
  const { data: islands, isLoading, isError } = useWikiMap();

  if (isLoading) {
    return <FullScreenMessage>Loading map…</FullScreenMessage>;
  }

  if (isError || !islands) {
    return <FullScreenMessage>Couldn&apos;t load the map. Is the API running?</FullScreenMessage>;
  }

  return (
    <Canvas camera={{ position: [250, 400, 700], fov: 50 }} frameloop="demand">
      <ambientLight intensity={0.6} />
      <directionalLight position={[200, 400, 200]} intensity={1} />
      <IslandMarkers islands={islands} />
      <OrbitControls target={[250, 0, 0]} />
    </Canvas>
  );
}

function FullScreenMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full w-full items-center justify-center text-sm text-neutral-500">
      {children}
    </div>
  );
}
