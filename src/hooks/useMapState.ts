"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

const ARC_PARAM = "arc";

/**
 * The active arc lives in the URL, not in component state, so a view is always
 * shareable and the back button steps through the journey.
 */
export function useMapState() {
  const router = useRouter();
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
      // previous page under dozens of history entries.
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  return { activeArcOrder, setActiveArcOrder };
}
