"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

const ARC_PARAM = "arc";

/**
 * The active arc lives in the URL, not in component state, so a view is always
 * shareable and the back button steps through the journey.
 */
export function useMapState() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const raw = searchParams.get(ARC_PARAM);
  const parsed = raw === null ? NaN : Number(raw);
  const activeArcOrder = Number.isFinite(parsed) && parsed > 0 ? parsed : null;

  const setActiveArcOrder = useCallback(
    (globalOrder: number) => {
      const next = new URLSearchParams(searchParams);
      next.set(ARC_PARAM, String(globalOrder));

      // replace, not push: dragging the timeline would otherwise bury the
      // previous page under dozens of history entries. And the browser's own, not the router's: the
      // arc only filters what's already here (RN11), so there's nothing to ask the server for. Next
      // keeps useSearchParams in step with it.
      window.history.replaceState(null, "", `${pathname}?${next}`);
    },
    [pathname, searchParams],
  );

  return { activeArcOrder, setActiveArcOrder };
}
