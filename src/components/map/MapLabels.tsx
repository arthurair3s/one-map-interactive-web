"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FOV_DEG } from "@/hooks/useMapCamera";
import type { Locale } from "@/i18n/config";
import type { WikiMapItem } from "@/types/wiki";
import { CAMERA_DISTANCE } from "./IsometricCamera";
import { ISLAND_WORLD_RADIUS } from "./IslandNode";
import { visibleLabels } from "./labelLayout";
import { drawLabel, LABEL_FONT, measureLabel, type LabelKind } from "./labelTexture";
import type { Terrain } from "./terrains";

/** World units visible top to bottom at distance 1 from the camera. */
const VIEW_HEIGHT_AT_1 = 2 * Math.tan(((FOV_DEG * Math.PI) / 180) / 2);

const FADE_SPEED = 9;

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
function MapLabel({ text, kind, selected, visible, fontReady, position, onClick }: {
  text: string;
  kind: LabelKind;
  selected: boolean;
  visible: boolean;
  fontReady: boolean;
  position: [number, number, number];
  onClick: () => void;
}) {
  const viewHeight = useThree((state) => state.size.height);
  const resolution = useThree((state) => state.viewport.dpr) * 2;
  const material = useRef<THREE.SpriteMaterial>(null);

  const { texture, width, height } = useMemo(
    () => drawLabel(text, kind, selected, fontReady, resolution),
    [text, kind, selected, fontReady, resolution],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  // Names trade places as the zoom changes; fading keeps that from reading as a flicker.
  useFrame((_, delta) => {
    if (!material.current) return;
    material.current.opacity = THREE.MathUtils.damp(material.current.opacity, visible ? 1 : 0, FADE_SPEED, delta);
    material.current.visible = material.current.opacity > 0.01;
  });

  const unitsPerPixel = VIEW_HEIGHT_AT_1 / viewHeight;

  return (
    // depthTest off on purpose: a map label reads like UI, not scene geometry — it
    // shouldn't disappear behind the terrain or another island. renderOrder draws it last.
    <sprite
      position={position}
      center={[0.5, 1]}
      scale={[width * unitsPerPixel, height * unitsPerPixel, 1]}
      renderOrder={999}
      // Raycasting ignores opacity: a hidden name must not take clicks meant for the map.
      onClick={
        visible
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
const placeAnchorZ = (island: WikiMapItem) => island.coordinates.z + ISLAND_WORLD_RADIUS * island.scale * 1.22;

/** Every name on the map, laid out together — one label can't know it's in the way of
 *  another. Which ones show at each zoom is decided in labelLayout.ts. */
export function MapLabels({ islands, terrains, locale, cameraHeight, selectedId, searching, onSelectIsland, onSelectLand }: {
  islands: WikiMapItem[];
  terrains: Terrain[];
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

  const { places, lands, input } = useMemo(() => {
    const places = islands.map((island) => ({
      island,
      box: {
        id: `island:${island.id}`,
        x: island.coordinates.x,
        y: island.coordinates.y,
        z: placeAnchorZ(island),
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
        landWidth: terrain.width,
        places: places.filter(({ island }) => terrain.places.includes(island.slug)).map(({ box }) => box),
      },
    }));
    const onLand = new Set(lands.flatMap(({ box }) => box.places));

    return {
      places,
      lands,
      input: {
        lands: lands.map(({ box }) => box),
        islands: places.map(({ box }) => box).filter((box) => !onLand.has(box)),
      },
    };
  }, [islands, terrains, locale, fontReady]);

  const visible = useMemo(
    () =>
      visibleLabels({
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
          visible={visible.has(box.id)}
          fontReady={fontReady}
          position={[box.x, box.y + 0.5, box.z]}
          onClick={() => onSelectLand(terrain)}
        />
      ))}
      {places.map(({ island, box }) => (
        <MapLabel
          key={box.id}
          text={island.name}
          kind="place"
          selected={island.id === selectedId}
          visible={visible.has(box.id)}
          fontReady={fontReady}
          position={[box.x, box.y + 0.5, box.z]}
          onClick={() => onSelectIsland(island)}
        />
      ))}
    </>
  );
}
