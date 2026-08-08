"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { IslandDetailsView } from "@/components/island/IslandDetailsView";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Centred modal shown when an island route is intercepted over the live map.
 * The map keeps running behind the scrim — closing is a history step, not a page load.
 *
 * The scrim covering the viewport is load-bearing, not decoration: it makes a second
 * island unclickable while this one is open, which is what keeps the history to a
 * single modal entry (see MapCanvas — one island at a time, by construction).
 */
export function IslandModal({ slug }: { slug: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { activeArcOrder } = useMapState();
  const arcs = useWikiArcs();
  const map = useWikiMap();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Whatever arc the journey is on; falling back to the island's first appearance
  // keeps a bare link spoiler-safe (frontend-planning.md §2.1).
  const arcList = arcs.data ?? [];
  const island = map.data?.find((item) => item.slug === slug);
  const wantedOrder = activeArcOrder ?? island?.firstAppearanceGlobalOrder ?? null;
  const arcId = arcList.find((arc) => arc.globalOrder === wantedOrder)?.id ?? null;

  const details = useIslandDetails(slug, arcId);

  useEffect(() => {
    // Focus moves into the dialog so the keyboard isn't left behind on the map.
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") router.back();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div
      // mousedown, not click: a text selection that starts inside the card and
      // releases over the scrim would otherwise close the modal mid-drag.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) router.back();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[2px] animate-[scrim-in_280ms_var(--ease-out-soft)]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={details.data?.name ?? t.island.loading}
        // max-h, not h: island content varies wildly (some have one event, some a dozen),
        // and a fixed height leaves half the card empty on the sparse ones.
        className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-panel animate-[modal-in_280ms_var(--ease-out-soft)]"
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <p className="truncate text-xs text-text-mute">
            {details.data?.name ?? slug} <span aria-hidden="true">›</span>{" "}
            <span className="font-medium text-text">{t.island.overview}</span>
          </p>

          <button
            ref={closeRef}
            type="button"
            onClick={() => router.back()}
            aria-label={t.island.close}
            title={t.island.close}
            className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border text-text-mute transition-colors duration-[120ms] hover:text-text"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {details.isPending ? (
            <p className="text-[13px] text-text-mute">{t.island.loading}</p>
          ) : details.isError || !details.data ? (
            <p className="text-[13px] text-text-mute">{t.island.notFound}</p>
          ) : (
            <>
              <h1 className="mb-5 text-xl font-medium text-text">{details.data.name}</h1>
              <IslandDetailsView island={details.data} t={t} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
