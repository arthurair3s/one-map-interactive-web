"use client";

import { Canvas } from "@react-three/fiber";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMapCamera, FOV_DEG } from "@/hooks/useMapCamera";
import { useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";
import { ContextBadge } from "@/components/ui/ContextBadge";
import { MapHeader } from "@/components/ui/MapHeader";
import { Timeline } from "@/components/ui/Timeline";
import { ZoomControls } from "@/components/ui/ZoomControls";
import { IslandNode } from "./IslandNode";
import { IsometricCamera } from "./IsometricCamera";
import { Ocean } from "./Ocean";

export function MapCanvas() {
  const { t, locale } = useI18n();
  const map = useWikiMap();
  const arcs = useWikiArcs();
  const { activeArcOrder, setActiveArcOrder } = useMapState();

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { target, attach, isPanning, zoomIn, zoomOut, lookAt, fitTo, worldPerPixel, handlers } =
    useMapCamera({ x: 0, z: 0 });
  const router = useRouter();
  const pathname = usePathname();
  const hasFramed = useRef(false);

  // No arc in the URL means "the whole story so far" — the last arc.
  const arcList = useMemo(() => arcs.data ?? [], [arcs.data]);
  const effectiveArcOrder =
    activeArcOrder ?? (arcList.length > 0 ? arcList[arcList.length - 1].globalOrder : 0);

  // RN11: an island shows once the journey reaches its first appearance, and
  // stays from then on. Filtering happens here, in memory — never over the wire.
  const visibleIslands = useMemo(() => {
    const query = search.trim().toLowerCase();

    return (map.data ?? []).filter(
      (island) =>
        island.firstAppearanceGlobalOrder <= effectiveArcOrder &&
        (query === "" || island.name.toLowerCase().includes(query)),
    );
  }, [map.data, effectiveArcOrder, search]);

  // Frame the whole route once, on first load. Afterwards the view belongs to the
  // user — refitting on every timeline drag would yank the camera out from under them.
  useEffect(() => {
    if (hasFramed.current || !map.data || map.data.length === 0) return;

    hasFramed.current = true;
    fitTo(map.data.map((island) => ({ x: island.coordinates.x, z: island.coordinates.z })));
  }, [map.data, fitTo]);

  // The panel covers the right edge, so slide the view right by half its width —
  // otherwise the island you just clicked ends up hidden behind it.
  const panelOpen = pathname.includes("/islands/");
  const viewTarget = useMemo(() => {
    if (!panelOpen || typeof window === "undefined" || window.innerWidth < 768) return target;

    const panelWidth = Math.min(window.innerWidth * 0.34, 420);
    return { ...target, x: target.x + (panelWidth / 2) * worldPerPixel(target.height) };
  }, [panelOpen, target, worldPerPixel]);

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
      <Canvas camera={{ fov: FOV_DEG, near: 1, far: 6000 }} gl={{ antialias: true }}>
        <color attach="background" args={["#6db8d8"]} />
        <fog attach="fog" args={["#8ec8e0", 700, 2200]} />

        <ambientLight intensity={1.5} color="#fff8e7" />
        <directionalLight position={[300, 500, 200]} intensity={1.9} color="#ffe8b0" />
        <directionalLight position={[-200, 300, -150]} intensity={0.5} color="#a0d8f0" />

        <IsometricCamera target={viewTarget} />
        <Ocean />

        {visibleIslands.map((island) => (
          <IslandNode
            key={island.id}
            position={[island.coordinates.x, island.coordinates.y, island.coordinates.z]}
            name={island.name}
            modelUrl={island.modelUrl}
            rotationY={island.rotationY}
            scale={island.scale}
            selected={selectedId === island.id}
            onSelect={() => {
              setSelectedId(island.id);
              lookAt(island.coordinates.x, island.coordinates.z);
              router.push(`/${locale}/islands/${island.slug}?arc=${effectiveArcOrder}`);
            }}
          />
        ))}
      </Canvas>

      <MapHeader search={search} onSearchChange={setSearch} />
      <ContextBadge />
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
