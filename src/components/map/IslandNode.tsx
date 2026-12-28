"use client";

import { Line } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { LayeredModel } from "./LayeredModel";

/** Radius in world units of an island at scale 1: the procedural geometry is drawn to it,
 *  the modal preview fits models to it, and on the map it sizes ring, name offset and hit area. */
export const ISLAND_WORLD_RADIUS = 30;

/** The browser also calls it a click when the map is dragged by an island: the island follows the
 *  cursor, so it's still under it at the end. In pixels, with some slack for fingers. */
export const isDrag = (event: ThreeEvent<MouseEvent>) => event.delta > 8;

/** The selection ring, at radius 1. A line, not a flat ring: it's as thin on screen up close, where
 *  the camera now stops, as from afar. */
const RING = Array.from({ length: 97 }, (_, i): [number, number, number] => {
  const angle = (i / 96) * Math.PI * 2;
  return [Math.cos(angle), 0, Math.sin(angle)];
});

/** Marks what an island is clicked on, for TerrainLayer: a village wins over the land it stands on. */
const PLACE_MARK = { place: true };

// Scene colors are literal on purpose: they belong to the 3D world (sand, foliage,
// rock), not to the interface. UI chrome always goes through design tokens.
const SAND = "#d9c08a";
const SAND_LIT = "#e6d0a2";
const GRASS = "#5e9a55";
const GRASS_LIT = "#6fae63";
const GRASS_DARK = "#4a7f44";
const ROCK = "#2c5f86";
const TRUNK = "#5c4a2a";

/** Stand-in for an island nobody has modeled yet (empty modelUrl), drawn to
 *  ISLAND_WORLD_RADIUS. Never a loading state: an island with a model shows its own basic
 *  layer while the details download (LayeredModel). */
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

/** The island's own model, with no map-specific trappings (position, label, hit area,
 *  selection ring) — GLB when there's a modelUrl, the procedural stand-in otherwise.
 *  Shared with IslandModelPreview (design-system.md §3.7), so the modal's close-up view
 *  is built from the exact same geometry as what's drawn on the map, not a lookalike. */
export function IslandModel({
  modelUrl,
  selected = false,
  fit = false,
  scale = 1,
}: {
  modelUrl?: string | null;
  selected?: boolean;
  /** Resize and center the model to ISLAND_WORLD_RADIUS, to show it by itself. On the map
   *  models are drawn as authored: they share one scale and one sea level
   *  (docs/3d-pipeline.md §2), and resizing any of them would break their proportions. */
  fit?: boolean;
  /** Only for the stand-in: real models already come in their final size. */
  scale?: number;
}) {
  return modelUrl ? (
    <LayeredModel path={modelUrl} fitTo={fit ? ISLAND_WORLD_RADIUS * 2 : undefined} />
  ) : (
    <group scale={scale}>
      <ProceduralIsland selected={selected} />
    </group>
  );
}

export interface IslandNodeProps {
  position: [number, number, number];
  modelUrl?: string | null;
  rotationY: number;
  scale: number;
  selected: boolean;
  /** Stands on a landmass shared with other places (TerrainLayer). */
  onTerrain: boolean;
  /** Left out while the reader doesn't know the island: there's nothing to click under the clouds. */
  onSelect?: () => void;
}

export function IslandNode({
  position,
  modelUrl,
  rotationY,
  scale,
  selected,
  onTerrain,
  onSelect,
}: IslandNodeProps) {
  const ringRadius = ISLAND_WORLD_RADIUS * scale;

  const select =
    onSelect &&
    ((event: ThreeEvent<MouseEvent>) => {
      // The hit area below is tall enough to stand in front of a neighbor's name.
      if (event.intersections.some(({ eventObject }) => eventObject.userData.label)) return;
      event.stopPropagation();
      if (!isDrag(event)) onSelect();
    });

  return (
    <group position={position}>
      {/* On a terrain the ground would swallow the ring, so it's drawn over everything. An
          island by itself sits in open sea: there the ring goes around it, behind the hills. */}
      {selected && (
        <Line
          points={RING}
          scale={ringRadius * 1.12}
          position={[0, 0.5, 0]}
          lineWidth={2.5}
          color="#eaf3fc"
          transparent
          opacity={0.9}
          depthTest={!onTerrain}
          renderOrder={998}
        />
      )}

      {/* Invisible cylinder: gives the island a forgiving hit area instead of
          requiring a click on the exact geometry. */}
      <mesh position={[0, 20, 0]} visible={false} userData={PLACE_MARK} onClick={select}>
        <cylinderGeometry args={[ringRadius, ringRadius, 55, 8]} />
      </mesh>

      <group rotation={[0, (rotationY * Math.PI) / 180, 0]} userData={PLACE_MARK} onClick={select}>
        <IslandModel modelUrl={modelUrl} selected={selected} scale={scale} />
      </group>
    </group>
  );
}
