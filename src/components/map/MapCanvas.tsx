"use client";

import { Canvas } from "@react-three/fiber";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMapCamera, FOV_DEG } from "@/hooks/useMapCamera";
import { resolveArcOrder, useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";
import type { WikiMapItem } from "@/types/wiki";
import { MapHeader } from "@/components/ui/MapHeader";
import { Timeline } from "@/components/ui/Timeline";
import { ZoomControls } from "@/components/ui/ZoomControls";
import { CloudsLayer } from "./CloudsLayer";
import { hazeRange } from "./haze";
import { ISLAND_WORLD_RADIUS, IslandNode } from "./IslandNode";
import { IsometricCamera } from "./IsometricCamera";
import { MapLabels } from "./MapLabels";
import { SCENERY } from "./scenery";
import { SceneryLayer } from "./SceneryLayer";
import { LivingSea } from "./sea/LivingSea";
import { SeaClock } from "./sea/seaTime";
import { SpoilerClouds } from "./SpoilerClouds";
import { cloudPatches } from "./spoilers";
import { clampToStage, STAGE } from "./stage";
import { StageEdges } from "./StageEdges";
import { TerrainLayer } from "./TerrainLayer";
import { drawnTerrains, isLandKnown, TERRAINS, type Terrain } from "./terrains";

const SELECTED_ISLAND_STORAGE_KEY = "one-map:selected-island";

export function MapCanvas() {
  const { t, locale } = useI18n();
  const map = useWikiMap();
  const arcs = useWikiArcs();
  const { activeArcOrder, setActiveArcOrder } = useMapState();

  const [search, setSearch] = useState("");
  // Persisted like the camera target below: which island is "marked" (first-click
  // state, see onSelect) is part of the same view a reader shouldn't lose on refresh.
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    try {
      const raw = sessionStorage.getItem(SELECTED_ISLAND_STORAGE_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (selectedId === null) {
        sessionStorage.removeItem(SELECTED_ISLAND_STORAGE_KEY);
      } else {
        sessionStorage.setItem(SELECTED_ISLAND_STORAGE_KEY, String(selectedId));
      }
    } catch {
      // Storage unavailable — the marker just won't survive a refresh this time.
    }
  }, [selectedId]);

  const { target, attach, isPanning, zoomIn, zoomOut, lookAt, fitTo, hasRestoredTarget, handlers } = useMapCamera(
    { x: 0, z: 0 },
    clampToStage,
  );
  const router = useRouter();
  const pathname = usePathname();
  const hasFramed = useRef(false);

  // No arc in the URL — or one that doesn't match anything anymore, e.g. a stale link
  // from before a reseed — means the start of the journey: the first arc. Starting any later
  // would lift the clouds off places the reader never asked to see.
  const arcList = useMemo(() => arcs.data ?? [], [arcs.data]);
  const effectiveArcOrder = resolveArcOrder(activeArcOrder, arcList) ?? arcList[0]?.globalOrder ?? 0;

  // Everything is on the map from the first arc on. What changes along the timeline is what the
  // reader knows (RN11): the rest lies under clouds, with no name and nothing to click. Worked out
  // here, in memory — never over the wire.
  const islands = useMemo(() => map.data ?? [], [map.data]);
  const terrains = useMemo(() => drawnTerrains(TERRAINS, islands), [islands]);
  const everything = useMemo(() => ({ islands, terrains, scenery: SCENERY }), [islands, terrains]);
  const knownIslands = useMemo(
    () => islands.filter((island) => island.firstAppearanceGlobalOrder <= effectiveArcOrder),
    [islands, effectiveArcOrder],
  );
  const knownTerrains = useMemo(
    () => terrains.filter((terrain) => isLandKnown(terrain, islands, effectiveArcOrder)),
    [terrains, islands, effectiveArcOrder],
  );
  const patches = useMemo(
    () => cloudPatches(islands, terrains, effectiveArcOrder, ISLAND_WORLD_RADIUS),
    [islands, terrains, effectiveArcOrder],
  );
  // The search picks names, not islands: typing shouldn't make anything disappear.
  const namedIslands = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query === "" ? knownIslands : knownIslands.filter((island) => island.name.toLowerCase().includes(query));
  }, [knownIslands, search]);

  // Frame the whole route once, on first-ever load. Afterwards the view belongs to the
  // user — refitting on every timeline drag would yank the camera out from under them,
  // and a restored session (useMapCamera read a saved view from sessionStorage) means
  // there's no "first load" framing to do at all — the saved view already wins.
  useEffect(() => {
    if (hasFramed.current || !map.data || map.data.length === 0) return;

    hasFramed.current = true;
    if (hasRestoredTarget) return;
    fitTo([...STAGE.opening, ...map.data.map((island) => ({ x: island.coordinates.x, z: island.coordinates.z }))]);
  }, [map.data, fitTo, hasRestoredTarget]);

  const modalOpen = pathname.includes("/islands/");

  function selectIsland(island: WikiMapItem) {
    // First click just marks the island (pin + camera pan) — a tap on the map
    // shouldn't jump straight into a modal. Only a second click on the island
    // that's already marked opens it; clicking a different island re-targets
    // instead of opening, so the ritual is per-island, not a global toggle.
    if (selectedId !== island.id) {
      setSelectedId(island.id);
      lookAt(island.coordinates.x, island.coordinates.z);
      return;
    }

    // One island open at a time. The modal's scrim already blocks map clicks,
    // so this normally can't fire while open — but a deep link or a
    // programmatic jump could, and push would bury the map under two modals,
    // making close take two presses. Same reasoning as the timeline in useMapState.
    const href = `/${locale}/islands/${island.slug}?arc=${effectiveArcOrder}`;
    if (modalOpen) {
      router.replace(href);
    } else {
      router.push(href);
    }
  }

  // Frames the places of a land, each with its own size around it, so their names fit.
  function showPlaces(terrain: Terrain) {
    fitTo(
      knownIslands
        .filter((island) => terrain.places.includes(island.slug))
        .flatMap(({ coordinates: { x, z }, scale }) => {
          const r = ISLAND_WORLD_RADIUS * scale;
          return [{ x: x - r, z: z - r }, { x: x + r, z: z + r }];
        }),
    );
  }

  if (map.isPending || arcs.isPending) {
    return <Centered>{t.map.loading}</Centered>;
  }

  if (map.isError || arcs.isError) {
    return (
      <Centered>
        <p>{t.map.error}</p>
        <button
          type="button"
          onClick={() => {
            void map.refetch();
            void arcs.refetch();
          }}
          className="mt-3 rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-text"
        >
          {t.map.retry}
        </button>
      </Centered>
    );
  }

  return (
    <div
      ref={attach}
      {...handlers}
      className={`absolute inset-0 touch-none ${isPanning ? "cursor-grabbing" : "cursor-grab"}`}
    >
      {/* near as far out as it can go (the camera never gets closer than ~80 units to anything):
          roads and ground are layers a hair apart, and depth precision is what keeps them from
          flickering into each other when zoomed out. */}
      <Canvas camera={{ fov: FOV_DEG, near: 20, far: 9000 }} gl={{ antialias: true }}>
        <color attach="background" args={["#6db8d8"]} />
        <fog attach="fog" args={["#8ec8e0"]} {...hazeRange(target.height)} />

        <ambientLight intensity={1.5} color="#fff8e7" />
        <directionalLight position={[300, 500, 200]} intensity={1.9} color="#ffe8b0" />
        <directionalLight position={[-200, 300, -150]} intensity={0.5} color="#a0d8f0" />

        <IsometricCamera target={target} />
        <SeaClock />
        <LivingSea />
        <StageEdges stage={STAGE} />
        <TerrainLayer terrains={terrains} />
        <SceneryLayer
          scenery={SCENERY}
          after={[...terrains.map(({ modelPath }) => modelPath), ...islands.flatMap(({ modelUrl }) => modelUrl || [])]}
        />

        {islands.map((island) => {
          const known = island.firstAppearanceGlobalOrder <= effectiveArcOrder;

          return (
            <IslandNode
              key={island.id}
              position={[island.coordinates.x, island.coordinates.y, island.coordinates.z]}
              modelUrl={island.modelUrl}
              rotationY={island.rotationY}
              scale={island.scale}
              selected={known && selectedId === island.id}
              onTerrain={terrains.some((terrain) => terrain.places.includes(island.slug))}
              onSelect={known ? () => selectIsland(island) : undefined}
            />
          );
        })}

        <SpoilerClouds patches={patches} />

        <MapLabels
          islands={namedIslands}
          terrains={knownTerrains}
          everything={everything}
          locale={locale}
          cameraHeight={target.height}
          selectedId={selectedId}
          searching={search.trim() !== ""}
          onSelectIsland={selectIsland}
          onSelectLand={showPlaces}
        />
      </Canvas>

      <CloudsLayer />

      <MapHeader search={search} onSearchChange={setSearch} />
      <ZoomControls onZoomIn={zoomIn} onZoomOut={zoomOut} />
      <Timeline arcs={arcList} activeArcOrder={effectiveArcOrder} onChange={setActiveArcOrder} />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-ground text-[13px] text-text-mute">
      {children}
    </div>
  );
}
