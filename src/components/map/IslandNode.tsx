"use client";

import { Html, useGLTF } from "@react-three/drei";
import React, { Suspense, useMemo } from "react";
import * as THREE from "three";

/** Target radius in world units for an island at scale 1. Both the procedural
 *  geometry and the GLB auto-sizer are built against this number. */
export const ISLAND_WORLD_RADIUS = 30;

// Scene colors are literal on purpose: they belong to the 3D world (sand, foliage,
// rock), not to the interface. UI chrome always goes through design tokens.
const SAND = "#d9c08a";
const SAND_LIT = "#e6d0a2";
const GRASS = "#5e9a55";
const GRASS_LIT = "#6fae63";
const GRASS_DARK = "#4a7f44";
const ROCK = "#2c5f86";
const TRUNK = "#5c4a2a";

class ModelErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Stand-in island, drawn to ISLAND_WORLD_RADIUS. Used whenever a model is
 *  missing or fails to load, so the map is never empty. */
function ProceduralIsland({ selected }: { selected: boolean }) {
  const r = ISLAND_WORLD_RADIUS;

  return (
    <group>
      <mesh position={[0, -5, 0]}>
        <cylinderGeometry args={[r * 0.9, r * 1.02, 10, 12]} />
        <meshToonMaterial color={ROCK} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[r * 0.77, r * 0.9, 6, 12]} />
        <meshToonMaterial color={selected ? SAND_LIT : SAND} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[r * 0.55, r * 0.77, 5, 12]} />
        <meshToonMaterial color={selected ? GRASS_LIT : GRASS} />
      </mesh>
      <mesh position={[0, 12, 0]}>
        <coneGeometry args={[r * 0.42, 18, 10]} />
        <meshToonMaterial color={GRASS_DARK} />
      </mesh>

      {([
        [-r * 0.42, 7, -r * 0.28],
        [r * 0.46, 7, r * 0.2],
        [-r * 0.14, 7, r * 0.5],
      ] as const).map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh>
            <cylinderGeometry args={[1, 1.4, 8, 6]} />
            <meshToonMaterial color={TRUNK} />
          </mesh>
          <mesh position={[0, 7, 0]}>
            <coneGeometry args={[5, 9, 7]} />
            <meshToonMaterial color={GRASS_DARK} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Loads a .glb and normalizes it: any source scale ends up at the same footprint,
 *  resting on y=0. Lets models from different authors drop in without hand-tuning. */
function GLBIsland({ url, targetDiameter }: { url: string; targetDiameter: number }) {
  const { scene } = useGLTF(url);

  const normalized = useMemo(() => {
    const clone = scene.clone();

    const size = new THREE.Vector3();
    new THREE.Box3().setFromObject(clone).getSize(size);
    const footprint = Math.max(size.x, size.z, 0.001);

    clone.scale.setScalar(targetDiameter / footprint);

    const minY = new THREE.Box3().setFromObject(clone).min.y;
    clone.position.y -= minY;

    return clone;
  }, [scene, targetDiameter]);

  return <primitive object={normalized} />;
}

export interface IslandNodeProps {
  position: [number, number, number];
  name: string;
  modelUrl?: string | null;
  rotationY: number;
  scale: number;
  selected: boolean;
  onSelect: () => void;
}

export function IslandNode({
  position,
  name,
  modelUrl,
  rotationY,
  scale,
  selected,
  onSelect,
}: IslandNodeProps) {
  const ringRadius = ISLAND_WORLD_RADIUS * scale;

  const select = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    onSelect();
  };

  return (
    <group position={position}>
      {selected && (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[ringRadius * 1.08, ringRadius * 1.2, 64]} />
          <meshBasicMaterial color="#eaf3fc" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Invisible cylinder: gives the island a forgiving hit area instead of
          requiring a click on the exact geometry. */}
      <mesh position={[0, 20, 0]} visible={false} onClick={select}>
        <cylinderGeometry args={[ringRadius, ringRadius, 55, 8]} />
      </mesh>

      <group rotation={[0, (rotationY * Math.PI) / 180, 0]} scale={scale} onClick={select}>
        {modelUrl ? (
          <ModelErrorBoundary fallback={<ProceduralIsland selected={selected} />}>
            <Suspense fallback={<ProceduralIsland selected={selected} />}>
              <GLBIsland url={modelUrl} targetDiameter={ISLAND_WORLD_RADIUS * 2} />
            </Suspense>
          </ModelErrorBoundary>
        ) : (
          <ProceduralIsland selected={selected} />
        )}
      </group>

      {/* Name written near the island like a place name on a chart — the antique
          hand (Kauffer Hand, see globals.css @font-face) does the "old map" work,
          so this can stay a plain <Html> label instead of in-scene SDF text.
          drei's Text (troika) renders glyphs via its own internal WebGL context for
          SDF generation, which reliably crashes the whole canvas ("Context Lost")
          under software rendering — reproduced even with troika's own default font,
          so it's the renderer, not Kauffer Hand. `transform + sprite` keeps this
          anchored to the island's real matrix (synced with the mesh every frame,
          not recomputed from a screen projection) while still facing the camera. */}
      <Html
        transform
        sprite
        position={[0, -60 * scale, 0]}
        distanceFactor={260}
        zIndexRange={[10, 0]}
      >
        <button
          type="button"
          onClick={onSelect}
          data-selected={selected || undefined}
          className="cursor-pointer whitespace-nowrap font-map text-xl text-[#f4ecd8] [-webkit-text-stroke:1px_#0b2a47] [paint-order:stroke_fill] drop-shadow-[0_2px_2px_rgb(0_0_0_/_0.45)] data-selected:text-primary-100"
        >
          {name}
        </button>
      </Html>
    </group>
  );
}
