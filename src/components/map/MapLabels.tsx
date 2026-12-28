"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FOV_DEG } from "@/hooks/useMapCamera";
import type { Locale } from "@/i18n/config";
import type { WikiMapItem } from "@/types/wiki";
import { CAMERA_DISTANCE } from "./IsometricCamera";
import { isDrag, ISLAND_WORLD_RADIUS } from "./IslandNode";
import { hasRoom, placeLabel, roundIslandSpot, type LabelKind, type LabelSpot } from "./labelPlacement";
import spots from "./labelSpots.json";
import { drawLabel, LABEL_FONT } from "./labelTexture";
import type { Scenery } from "./scenery";
import type { Landmark } from "./stage";
import type { Terrain } from "./terrains";

/** One per land and per island, by slug. Written by 3d/pipeline.py names, in the docs repo; don't edit it by hand. */
const SPOTS = spots as unknown as Record<string, LabelSpot>;

/** Where an island's name lies, and the island's own outline with it. */
export const islandSpot = ({ slug, modelUrl, scale }: WikiMapItem): LabelSpot =>
  (modelUrl && SPOTS[slug]) || roundIslandSpot(ISLAND_WORLD_RADIUS * scale);
export const landSpot = ({ slug }: { slug: string }) => SPOTS[slug];

/** World units visible top to bottom at distance 1 from the camera. */
const VIEW_HEIGHT_AT_1 = 2 * Math.tan(((FOV_DEG * Math.PI) / 180) / 2);

const FADE_SPEED = 7;

/** Just off the water. Names are drawn over everything anyway, but this is what clicks go by. */
const FLOAT = 0.6;

const PLANE = new THREE.PlaneGeometry();

/** Marks what a name is drawn on, for IslandNode: a name under the cursor wins over an island. */
export const LABEL_MARK = { label: true };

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
 * A name painted on the sea: a flat plane beside its island, part of the scene like the island
 * itself, so the two can't drift apart. It grows with the map between two limits (LETTERS), always
 * from the edge that touches the island.
 */
function MapLabel({ text, kind, spot, position, locale, fontReady, named, pinned = false, selected = false, onClick }: {
  text: string;
  kind: LabelKind;
  spot: LabelSpot;
  /** Of what it names: `spot` is measured from there. */
  position: [number, number, number];
  locale: Locale;
  fontReady: boolean;
  /** Whether it may show at all: known to the reader, and matching the search if there's one. */
  named: boolean;
  /** Asked for by the reader, so it shows even where there's hardly room. */
  pinned?: boolean;
  selected?: boolean;
  /** Names without a page of their own take none. */
  onClick?: () => void;
}) {
  const dpr = useThree((state) => state.viewport.dpr);
  const mesh = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const showing = useRef(false);

  const { texture, shape } = useMemo(
    () => drawLabel(text, kind, selected, fontReady, dpr),
    [text, kind, selected, fontReady, dpr],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  // By the real camera, frame by frame, and not by where the zoom is heading: the map glides
  // there, and names have to glide along.
  useFrame(({ camera, size }, delta) => {
    if (!mesh.current || !material.current) return;

    const pixelsPerUnit = size.height / (VIEW_HEIGHT_AT_1 * camera.position.y * CAMERA_DISTANCE);
    showing.current = named && (pinned || hasRoom(spot, locale, pixelsPerUnit, showing.current));
    material.current.opacity = THREE.MathUtils.damp(material.current.opacity, showing.current ? 1 : 0, FADE_SPEED, delta);
    mesh.current.visible = material.current.opacity > 0.01;

    const { x, z, width, depth } = placeLabel(spot, shape, kind, pixelsPerUnit);
    mesh.current.position.set(position[0] + x, position[1] + FLOAT, position[2] + z);
    mesh.current.scale.set(width, depth, 1);
  });

  return (
    <mesh
      ref={mesh}
      geometry={PLANE}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
      renderOrder={selected ? 1000 : 999}
      userData={LABEL_MARK}
      // Raycasting ignores opacity and `visible`: a hidden name must not take clicks meant for the map.
      raycast={function (this: THREE.Mesh, raycaster, hits) {
        if (showing.current && onClick) THREE.Mesh.prototype.raycast.call(this, raycaster, hits);
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (!isDrag(event)) onClick?.();
      }}
    >
      {/* No depth: it shouldn't sink into a hill or a wave. No fog nor tone mapping: it's ink, and
          has to read the same everywhere. */}
      <meshBasicMaterial
        ref={material}
        map={texture}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

/** Every name on the map. Where each one lies, and from which zoom there's room for it, was worked
 *  out beforehand (labelSpots.json): here they only show or hide, and never trade places. */
export function MapLabels({ islands, terrains, scenery, landmarks, namedIslands, namedTerrains, locale, selectedId, searching, onSelectIsland, onSelectLand }: {
  islands: WikiMapItem[];
  terrains: Terrain[];
  scenery: Scenery[];
  landmarks: Landmark[];
  /** What has a name right now: known, and matching the search if there's one. */
  namedIslands: WikiMapItem[];
  namedTerrains: Terrain[];
  locale: Locale;
  selectedId: number | null;
  /** With a search on, every island that still has a name is a result: it always shows. */
  searching: boolean;
  onSelectIsland: (island: WikiMapItem) => void;
  onSelectLand: (terrain: Terrain) => void;
}) {
  const fontReady = useLabelFont();
  const shared = { locale, fontReady };

  return (
    <>
      {landmarks.map(({ slug, name, position, size }) => (
        <MapLabel
          key={slug}
          {...shared}
          text={name}
          kind="land"
          spot={{ side: "on", shift: 0, size, from: { [locale]: 0 }, box: [0, 0, 0, 0] }}
          position={position}
          named
        />
      ))}
      {scenery.flatMap(({ names }) => names).map(({ slug, name, x, z }) => (
        <MapLabel
          key={slug}
          {...shared}
          text={name[locale]}
          kind="scenery"
          spot={landSpot({ slug })}
          position={[x, 0, z]}
          named={!searching}
        />
      ))}
      {terrains.map((terrain) => (
        <MapLabel
          key={terrain.slug}
          {...shared}
          text={terrain.name[locale]}
          kind="land"
          spot={landSpot(terrain)}
          position={terrain.position}
          named={namedTerrains.includes(terrain)}
          onClick={() => onSelectLand(terrain)}
        />
      ))}
      {islands.map((island) => (
        <MapLabel
          key={island.id}
          {...shared}
          text={island.name}
          kind="place"
          spot={islandSpot(island)}
          position={[island.coordinates.x, 0, island.coordinates.z]}
          named={namedIslands.includes(island)}
          selected={island.id === selectedId}
          pinned={searching || island.id === selectedId}
          onClick={() => onSelectIsland(island)}
        />
      ))}
    </>
  );
}
