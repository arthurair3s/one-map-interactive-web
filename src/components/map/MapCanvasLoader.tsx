"use client";

import dynamic from "next/dynamic";

// `ssr: false` dynamic imports must originate in a Client Component in this
// Next.js version — see AGENTS.md. The map itself stays client-only (WebGL via
// react-three-fiber, no SSR gain) — see frontend-planning.md §1/§2.
const MapCanvas = dynamic(
  () => import("@/components/map/MapCanvas").then((mod) => mod.MapCanvas),
  { ssr: false },
);

export function MapCanvasLoader() {
  return <MapCanvas />;
}
