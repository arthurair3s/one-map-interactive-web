"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { modalAt } from "./modalRoute";

// `ssr: false` dynamic imports must originate in a Client Component in this
// Next.js version — see AGENTS.md. The map itself stays client-only (WebGL via
// react-three-fiber, no SSR gain) — see frontend-planning.md §1/§2.
const MapCanvas = dynamic(
  () => import("@/components/map/MapCanvas").then((mod) => mod.MapCanvas),
  { ssr: false },
);

export function MapCanvasLoader() {
  // Under a modal the map is only scenery: `inert` keeps Tab, clicks and screen readers out of its
  // buttons, which is what makes the dialog really modal. It goes on being drawn as usual.
  const covered = modalAt(usePathname()) !== null;

  // Being covered takes the focus away from whatever opened the modal. Closing it gives the focus back.
  const mapRef = useRef<HTMLDivElement>(null);
  const focused = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!covered && document.activeElement === document.body) focused.current?.focus();
  }, [covered]);

  return (
    <div
      ref={mapRef}
      inert={covered}
      onFocus={(event) => (focused.current = event.target)}
      onBlur={() => {
        if (!mapRef.current?.inert) focused.current = null;
      }}
    >
      <MapCanvas />
    </div>
  );
}
