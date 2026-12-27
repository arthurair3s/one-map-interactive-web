"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FOV_DEG } from "@/hooks/useMapCamera";
import type { Locale } from "@/i18n/config";
import type { WikiMapItem } from "@/types/wiki";
import { CAMERA_DISTANCE } from "./IsometricCamera";
import { ISLAND_WORLD_RADIUS } from "./IslandNode";
import { layoutLabels, type Footprint, type Placement } from "./labelLayout";
import { drawLabel, LABEL_FONT, measureLabel, type LabelKind } from "./labelTexture";
import type { Scenery } from "./scenery";
import { STAGE } from "./stage";
import type { Terrain } from "./terrains";

/** World units visible top to bottom at distance 1 from the camera. */
const VIEW_HEIGHT_AT_1 = 2 * Math.tan(((FOV_DEG * Math.PI) / 180) / 2);

const FADE_SPEED = 9;
const SLIDE_SPEED = 10;

/** Depth of an island, as a fraction of its width: the API only knows its overall size. */
const ISLAND_DEPTH = 0.85;

// One shared load per session, not one per label.
let fontLoad: Promise<unknown> | null = null;
function useLabelFont() {
  const [ready, setReady] = useState(() => document.fonts.check(LABEL_FONT));

  useEffect(() => {
    if (ready) return;

    fontLoad ??= document.fonts.load(LABEL_FONT);
    let cancelled = false;
    fontLoad.then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  return ready;
}

/**
 * A name as real scene geometry, not a DOM overlay: a canvas-drawn texture on a
 * THREE.Sprite, projected in the same render pass and by the same camera matrix as the
 * island next to it, so the two can't drift apart under load (design-system.md §2.5).
 * `sizeAttenuation={false}` keeps it the same size on screen at every zoom.
 */
function MapLabel({ text, kind, selected, placement, fontReady, position, zAbove, onClick }: {
  text: string;
  kind: LabelKind;
  selected: boolean;
  /** Which side of the island it goes to; undefined while it has no room. */
  placement: Placement | undefined;
  fontReady: boolean;
  position: [number, number, number];
  /** Same as `position`'s z, for when the name goes above. */
  zAbove: number;
  /** Names without a page of their own take none. */
  onClick?: () => void;
}) {
  const viewHeight = useThree((state) => state.size.height);
  const resolution = useThree((state) => state.viewport.dpr) * 2;
  const sprite = useRef<THREE.Sprite>(null);
  const material = useRef<THREE.SpriteMaterial>(null);
  const visible = placement !== undefined;
  const [x, y, z] = position;

  const { texture, width, height } = useMemo(
    () => drawLabel(text, kind, selected, fontReady, resolution),
    [text, kind, selected, fontReady, resolution],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  // Names trade places as the zoom changes; fading keeps that from reading as a flicker.
  useFrame((_, delta) => {
    if (!material.current) return;
    const unseen = material.current.opacity <= 0.01;
    material.current.opacity = THREE.MathUtils.damp(material.current.opacity, visible ? 1 : 0, FADE_SPEED, delta);
    material.current.visible = material.current.opacity > 0.01;

    // Changing sides is a slide, not a jump — unless nobody is looking.
    if (!sprite.current || !placement) return;
    const { position: at, center } = sprite.current;
    const ease = unseen ? 1 : 1 - Math.exp(-SLIDE_SPEED * delta);
    at.z = THREE.MathUtils.lerp(at.z, placement.above ? zAbove : z, ease);
    center.x = THREE.MathUtils.lerp(center.x, 0.5 - placement.shift, ease);
    center.y = THREE.MathUtils.lerp(center.y, placement.above ? 0 : 1, ease);
  });

  const unitsPerPixel = VIEW_HEIGHT_AT_1 / viewHeight;

  return (
    // depthTest off on purpose: a map label reads like UI, not scene geometry — it
    // shouldn't disappear behind the terrain or another island. renderOrder draws it last.
    <sprite
      ref={sprite}
      position={[x, y, z]}
      scale={[width * unitsPerPixel, height * unitsPerPixel, 1]}
      renderOrder={999}
      // Raycasting ignores opacity: a hidden name must not take clicks meant for the map.
      onClick={
        visible && onClick
          ? (event) => {
              event.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <spriteMaterial
        ref={material}
        map={texture}
        sizeAttenuation={false}
        transparent
        opacity={0}
        depthWrite={false}
        depthTest={false}
      />
    </sprite>
  );
}

/** Where an island's name hangs from: just past its edge, straight down the map. Offset in
 *  Z and not Y, so it stays on the same plane as the island's base at every zoom. */
const anchorOffset = (island: WikiMapItem) => ISLAND_WORLD_RADIUS * island.scale * 1.22;

/** Every name on the map, laid out together — one label can't know it's in the way of
 *  another. Which ones show at each zoom is decided in labelLayout.ts. */
export function MapLabels({ islands, terrains, everything, locale, cameraHeight, selectedId, searching, onSelectIsland, onSelectLand }: {
  /** What has a name right now: known, and matching the search if there's one. */
  islands: WikiMapItem[];
  terrains: Terrain[];
  /** What takes up room on the map, named or not: names keep off it. Must be stable. */
  everything: { islands: WikiMapItem[]; terrains: Terrain[]; scenery: Scenery[] };
  locale: Locale;
  cameraHeight: number;
  selectedId: number | null;
  /** With a search on, every island left on the map is a result: its name always shows. */
  searching: boolean;
  onSelectIsland: (island: WikiMapItem) => void;
  onSelectLand: (terrain: Terrain) => void;
}) {
  const fontReady = useLabelFont();
  const viewHeight = useThree((state) => state.size.height);
  const pixelsPerUnit = viewHeight / (VIEW_HEIGHT_AT_1 * cameraHeight * CAMERA_DISTANCE);

  const { places, lands, landmarks, input } = useMemo(() => {
    const places = islands.map((island) => ({
      island,
      box: {
        id: `island:${island.id}`,
        x: island.coordinates.x,
        y: island.coordinates.y,
        z: island.coordinates.z + anchorOffset(island),
        ...measureLabel(island.name, "place", fontReady),
      },
    }));
    const lands = terrains.map((terrain) => ({
      terrain,
      box: {
        id: `land:${terrain.slug}`,
        ...terrain.label,
        y: 0,
        ...measureLabel(terrain.name[locale], "land", fontReady),
        zAbove: terrain.position[2] - terrain.depth / 2,
        landWidth: terrain.width,
        places: places.filter(({ island }) => terrain.places.includes(island.slug)).map(({ box }) => box),
      },
    }));
    const landmarks = STAGE.landmarks.map(({ slug, name, width, ...at }) => ({
      name,
      box: { id: `landmark:${slug}`, ...at, y: 0, ...measureLabel(name, "land", fontReady), landWidth: width, places: [] },
    }));
    const onLand = new Set(lands.flatMap(({ box }) => box.places));
    const alone = places.filter(({ box }) => !onLand.has(box));
    const footprints: Footprint[] = [
      ...everything.terrains.map(({ slug, position: [x, y, z], width, depth }) => ({ id: `land:${slug}`, x, y, z, width, depth })),
      ...everything.terrains.flatMap(({ slug, islets = [] }) =>
        islets.map((islet, i) => ({ id: `islet:${slug}:${i}`, y: 0, ...islet })),
      ),
      ...everything.islands
        .filter(({ slug }) => !everything.terrains.some(({ places }) => places.includes(slug)))
        .map((island) => {
          const width = 2 * ISLAND_WORLD_RADIUS * island.scale;
          return { id: `island:${island.id}`, ...island.coordinates, width, depth: width * ISLAND_DEPTH };
        }),
      ...everything.scenery.flatMap(({ slug, lands }) => lands.map((land, i) => ({ id: `scenery:${slug}:${i}`, y: 0, ...land, nameless: true }))),
      ...STAGE.ground.map((land, i) => ({ id: `barrier:${i}`, y: 0, ...land })),
    ];

    return {
      places,
      lands,
      landmarks,
      input: {
        lands: [...lands, ...landmarks].map(({ box }) => box),
        // Only these can change sides: a place on a land keeps to its spot, next to its neighbors.
        islands: alone.map(({ island, box }) => ({ ...box, zAbove: island.coordinates.z - anchorOffset(island) })),
        footprints,
      },
    };
  }, [islands, terrains, everything, locale, fontReady]);

  const placements = useMemo(
    () =>
      layoutLabels({
        ...input,
        pixelsPerUnit,
        pinned: new Set(
          places.filter(({ island }) => searching || island.id === selectedId).map(({ box }) => box.id),
        ),
      }),
    [input, places, pixelsPerUnit, searching, selectedId],
  );

  return (
    <>
      {lands.map(({ terrain, box }) => (
        <MapLabel
          key={box.id}
          text={terrain.name[locale]}
          kind="land"
          selected={false}
          placement={placements.get(box.id)}
          fontReady={fontReady}
          position={[box.x, box.y + 0.5, box.z]}
          zAbove={box.zAbove}
          onClick={() => onSelectLand(terrain)}
        />
      ))}
      {landmarks.map(({ name, box }) => (
        <MapLabel
          key={box.id}
          text={name}
          kind="land"
          selected={false}
          placement={placements.get(box.id)}
          fontReady={fontReady}
          position={[box.x, 0.5, box.z]}
          zAbove={box.zAbove ?? box.z}
        />
      ))}
      {places.map(({ island, box }) => (
        <MapLabel
          key={box.id}
          text={island.name}
          kind="place"
          selected={island.id === selectedId}
          placement={placements.get(box.id)}
          fontReady={fontReady}
          position={[box.x, box.y + 0.5, box.z]}
          zAbove={island.coordinates.z - anchorOffset(island)}
          onClick={() => onSelectIsland(island)}
        />
      ))}
    </>
  );
}
