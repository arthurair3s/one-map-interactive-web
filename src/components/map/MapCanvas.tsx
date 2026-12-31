"use client";

import { Canvas } from "@react-three/fiber";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMapCamera, FOV_DEG, type ClampTarget } from "@/hooks/useMapCamera";
import { useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";
import { resolveArcOrder } from "@/lib/arcs";
import { groupSagas } from "@/lib/sagas";
import { matches } from "@/lib/search";
import { createRenderer, useNoWebGL } from "@/lib/webgl";
import type { WikiMapItem } from "@/types/wiki";
import { MapHeader } from "@/components/ui/MapHeader";
import { MapLoading } from "@/components/ui/MapLoading";
import { Timeline } from "@/components/ui/Timeline";
import { ZoomControls } from "@/components/ui/ZoomControls";
import { CloudsLayer } from "./CloudsLayer";
import { DetailWatcher } from "./DetailWatcher";
import { HorizonHaze } from "./HorizonHaze";
import { ISLAND_WORLD_RADIUS } from "./IslandNode";
import { IsometricCamera } from "./IsometricCamera";
import { islandSpot, landSpot, MapLabels } from "./MapLabels";
import { MapScene } from "./MapScene";
import { modalAt } from "./modalRoute";
import { SeaClock } from "./sea/seaTime";
import { SlowFrames } from "./SlowFrames";
import { keepAbove, skyLands } from "./sky/skyLands";
import { cloudPatches } from "./spoilers";
import { clampToStage, STAGE } from "./stage";
import { drawnTerrains, isLandKnown, TERRAINS, type Terrain } from "./terrains";

const CAMERA = { fov: FOV_DEG, near: 20, far: 9000 };

const SELECTED_ISLAND_STORAGE_KEY = "one-map:selected-island";

export function MapCanvas() {
  const { t, locale } = useI18n();
  const noWebGL = useNoWebGL();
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

  // Inside the stage, and never through the ground of an island in the sky.
  const clamp = useMemo<ClampTarget>(() => {
    const lands = skyLands(TERRAINS, map.data ?? [], ISLAND_WORLD_RADIUS);
    return (target, aspect) => keepAbove(clampToStage(target, aspect), lands);
  }, [map.data]);
  const { attach, zoomIn, zoomOut, flyTo, fitTo, headingRef, seenRef, hasRestoredTarget, handlers } = useMapCamera(
    { x: 0, z: 0 },
    clamp,
  );
  const router = useRouter();
  const pathname = usePathname();
  const hasFramed = useRef(false);

  // No arc in the URL — or one that doesn't match anything anymore, e.g. a stale link
  // from before a reseed — means the start of the journey: the first arc. Starting any later
  // would lift the clouds off places the reader never asked to see.
  const arcList = useMemo(() => arcs.data ?? [], [arcs.data]);
  const sagaList = useMemo(() => groupSagas(arcList), [arcList]);
  const effectiveArcOrder =
    resolveArcOrder(activeArcOrder, arcList) ?? sagaList[0]?.endGlobalOrder ?? arcList[0]?.globalOrder ?? 0;

  // Everything is on the map from the first arc on. What changes along the timeline is what the
  // reader knows (RN11): the rest lies under clouds, with no name and nothing to click. Worked out
  // here, in memory — never over the wire.
  const islands = useMemo(() => map.data ?? [], [map.data]);
  const terrains = useMemo(() => drawnTerrains(TERRAINS, islands), [islands]);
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
  const namedIslands = useMemo(() => knownIslands.filter(({ name }) => matches(search, name)), [knownIslands, search]);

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

  const modalOpen = modalAt(pathname) !== null;

  // These keep their identity while nothing they depend on changes: MapScene goes by it to stay put.
  const goToIsland = useCallback((island: WikiMapItem) => {
    flyTo(island.coordinates, islandSpot(island).box);
    setSelectedId(island.id);
  }, [flyTo]);

  const openIsland = useCallback((island: WikiMapItem) => {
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
  }, [locale, effectiveArcOrder, modalOpen, router]);

  // First click just marks the island (pin + camera pan) — a tap on the map
  // shouldn't jump straight into a modal. Only a second click on the island
  // that's already marked opens it; clicking a different island re-targets
  // instead of opening, so the ritual is per-island, not a global toggle.
  const selectIsland = useCallback((island: WikiMapItem) => {
    goToIsland(island);
    if (selectedId === island.id) openIsland(island);
  }, [goToIsland, openIsland, selectedId]);

  const showLand = useCallback((terrain: Terrain) => {
    const [x, y, z] = terrain.position;
    flyTo({ x, y, z }, landSpot(terrain).box);
  }, [flyTo]);

  // Only what the reader knows, like the names on the map: the rest would tell what's ahead.
  const places = useMemo(
    () => [
      ...knownTerrains.map((terrain) => ({ id: terrain.slug, name: terrain.name[locale], goTo: () => showLand(terrain) })),
      ...knownIslands.map((island) => ({ id: island.slug, name: island.name, goTo: () => goToIsland(island), open: () => openIsland(island) })),
    ],
    [knownTerrains, knownIslands, locale, showLand, goToIsland, openIsland],
  );

  if (noWebGL) {
    return (
      <Centered>
        {/* Search engines draw no 3D either: this is about their browser, not about the page. */}
        <p className="text-text-soft" data-nosnippet="">{t.map.noWebGL}</p>
      </Centered>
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
      className="absolute inset-0 cursor-grab touch-none data-panning:cursor-grabbing"
    >
      {/* near and far follow the height of the camera (depthRange, IsometricCamera). */}
      <Canvas camera={CAMERA} gl={createRenderer} frameloop={modalOpen ? "demand" : "always"}>
        <color attach="background" args={["#6db8d8"]} />

        <ambientLight intensity={1.5} color="#fff8e7" />
        <directionalLight position={[300, 500, 200]} intensity={1.9} color="#ffe8b0" />
        <directionalLight position={[-200, 300, -150]} intensity={0.5} color="#a0d8f0" />

        {modalOpen && <SlowFrames />}
        <IsometricCamera headingRef={headingRef} seenRef={seenRef} />
        <HorizonHaze />
        <SeaClock />
        <DetailWatcher
          islands={islands}
          terrains={terrains}
          knownTerrains={knownTerrains}
          arcOrder={effectiveArcOrder}
          headingRef={headingRef}
          hasRestoredTarget={hasRestoredTarget}
        />
        <MapScene
          islands={islands}
          terrains={terrains}
          knownTerrains={knownTerrains}
          patches={patches}
          arcOrder={effectiveArcOrder}
          selectedId={selectedId}
          onSelectIsland={selectIsland}
          onSelectLand={showLand}
        />

        <MapLabels
          islands={islands}
          terrains={terrains}
          landmarks={STAGE.landmarks}
          namedIslands={namedIslands}
          namedTerrains={knownTerrains}
          locale={locale}
          selectedId={selectedId}
          searching={search.trim() !== ""}
          onSelectIsland={selectIsland}
          onSelectLand={showLand}
        />
      </Canvas>

      <CloudsLayer />

      <MapHeader places={places} search={search} onSearchChange={setSearch} />
      <ZoomControls onZoomIn={zoomIn} onZoomOut={zoomOut} />
      <MapLoading />
      <Timeline sagas={sagaList} activeArcOrder={effectiveArcOrder} onChange={setActiveArcOrder} />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-ground p-6 text-center text-[13px] text-text-mute">
      {/* Narrow enough for a longer message to stay readable. */}
      <div className="flex max-w-sm flex-col items-center">{children}</div>
    </div>
  );
}
