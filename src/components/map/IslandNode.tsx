"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { LayeredModel } from "./LayeredModel";

/** Radius in world units of an island at scale 1: the procedural geometry is drawn to it,
 *  the modal preview fits models to it, and on the map it sizes ring, label and hit area. */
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

const LABEL_FONT_FAMILY = "Kauffer Hand";
const LABEL_CANVAS_FONT_SIZE = 96;
const LABEL_FILL = "#f4ecd8";
const LABEL_FILL_SELECTED = "#eaf3fc";
const LABEL_STROKE = "#0b2a47";

// One shared load per session, not one per island — every IslandLabel awaits the
// same promise instead of each triggering its own document.fonts.load() call.
let kaufferHandReady: Promise<FontFace[]> | null = null;
function useKaufferHandReady() {
  const [ready, setReady] = useState(() => document.fonts.check(`${LABEL_CANVAS_FONT_SIZE}px "${LABEL_FONT_FAMILY}"`));

  useEffect(() => {
    if (ready) return;

    kaufferHandReady ??= document.fonts.load(`${LABEL_CANVAS_FONT_SIZE}px "${LABEL_FONT_FAMILY}"`);
    let cancelled = false;
    kaufferHandReady.then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  return ready;
}

/**
 * Name label as real scene geometry, not a DOM overlay: a canvas-drawn texture on a
 * THREE.Sprite. A DOM <Html> label is positioned by JS reading back the camera each
 * frame and writing a CSS transform — a different browser pipeline (style/compositor)
 * than the WebGL canvas paint, and the two can visibly drift apart under load, however
 * slightly. A Sprite is drawn in the exact same render pass as the island mesh next to
 * it, projected by the exact same camera matrix — there's no second pipeline for it to
 * fall out of step with. (`<Text>` from drei/troika would do this "properly", but it
 * spins up its own internal WebGL context for SDF glyph generation, which reliably
 * crashes the whole canvas — "Context Lost" — under software rendering; a hand-drawn
 * canvas texture needs no extra context at all.)
 */
function IslandLabel({ text, selected, position, onClick }: {
  text: string;
  selected: boolean;
  position: [number, number, number];
  onClick: (event: { stopPropagation: () => void }) => void;
}) {
  const fontReady = useKaufferHandReady();

  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    // Falls back to a system serif for the very first paint if Kauffer Hand hasn't
    // finished loading yet, instead of baking an invisible/blank canvas — the effect
    // above flips fontReady and this re-runs once the real font is available.
    const font = `${LABEL_CANVAS_FONT_SIZE}px "${fontReady ? LABEL_FONT_FAMILY : "serif"}"`;
    const strokeWidth = LABEL_CANVAS_FONT_SIZE * 0.12;

    ctx.font = font;
    const textWidth = ctx.measureText(text).width;
    const padX = LABEL_CANVAS_FONT_SIZE * 0.35;
    const padY = LABEL_CANVAS_FONT_SIZE * 0.55;

    canvas.width = Math.ceil(textWidth + strokeWidth * 2 + padX * 2);
    canvas.height = Math.ceil(LABEL_CANVAS_FONT_SIZE * 1.3 + padY);

    // Re-set after resizing: changing canvas.width/height clears context state.
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = LABEL_STROKE;
    ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = selected ? LABEL_FILL_SELECTED : LABEL_FILL;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    // The canvas is sized to fit the text, never a power of 2 — mipmapping a
    // non-power-of-2 texture is what produces that thin stretched sliver instead of
    // the label at some distances/angles. No mips, no anisotropy: a flat label at a
    // roughly constant apparent size doesn't need either.
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return { texture: tex, aspect: canvas.width / canvas.height };
  }, [text, selected, fontReady]);

  useEffect(() => () => texture.dispose(), [texture]);

  const height = 13;
  const width = height * aspect;

  return (
    // depthTest off on purpose: a map label reads like UI, not scene geometry — it
    // shouldn't disappear behind the ocean plane or another island just because its
    // pivot sits below their surface. renderOrder pushes it past normal opaque/
    // transparent sorting so it draws after (on top of) everything else in the scene.
    <sprite position={position} scale={[width, height, 1]} renderOrder={999} onClick={onClick}>
      <spriteMaterial map={texture} transparent depthWrite={false} depthTest={false} />
    </sprite>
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
      {/* depthTest off, like the label: a place on a terrain stands above y=0, and the
          ground would swallow the ring. */}
      {selected && (
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={998}>
          <ringGeometry args={[ringRadius * 1.08, ringRadius * 1.2, 64]} />
          <meshBasicMaterial color="#eaf3fc" transparent opacity={0.9} side={THREE.DoubleSide} depthTest={false} />
        </mesh>
      )}

      {/* Invisible cylinder: gives the island a forgiving hit area instead of
          requiring a click on the exact geometry. */}
      <mesh position={[0, 20, 0]} visible={false} onClick={select}>
        <cylinderGeometry args={[ringRadius, ringRadius, 55, 8]} />
      </mesh>

      <group rotation={[0, (rotationY * Math.PI) / 180, 0]} onClick={select}>
        <IslandModel modelUrl={modelUrl} selected={selected} scale={scale} />
      </group>

      {/* Offset in Z, not Y: the ring above sits at the same near-zero Y as the
          island's own base and only spreads out in the XZ plane — that's why it
          tracks the island perfectly at every zoom. A Y offset puts the label at a
          different depth from the island, and a perspective camera doesn't scale
          depth uniformly with zoom — the gap changes size relative to the island as
          the camera moves, reading as drift. Matching the ring's plane fixes that. */}
      <IslandLabel
        text={name}
        selected={selected}
        position={[0, 0.5, ringRadius * 1.35]}
        onClick={select}
      />
    </group>
  );
}
