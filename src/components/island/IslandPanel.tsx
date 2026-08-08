"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { IslandDetailsView } from "@/components/island/IslandDetailsView";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Slide-over shown when an island route is intercepted over the live map.
 * The map keeps running behind it — closing is a history step, not a page load.
 */
export function IslandPanel({ slug }: { slug: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { activeArcOrder } = useMapState();
  const arcs = useWikiArcs();
  const map = useWikiMap();

  // Whatever arc the journey is on; falling back to the island's first appearance
  // keeps a bare link spoiler-safe (frontend-planning.md §2.1).
  const arcList = arcs.data ?? [];
  const island = map.data?.find((item) => item.slug === slug);
  const wantedOrder = activeArcOrder ?? island?.firstAppearanceGlobalOrder ?? null;
  const arcId = arcList.find((arc) => arc.globalOrder === wantedOrder)?.id ?? null;

  const details = useIslandDetails(slug, arcId);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") router.back();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label={details.data?.name ?? t.island.loading}
      className="absolute inset-x-0 bottom-0 z-40 flex h-[62dvh] flex-col border-t border-border bg-surface shadow-panel md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-[min(34%,420px)] md:border-t-0 md:border-l"
    >
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <p className="truncate text-xs text-text-mute">
          {details.data?.name ?? slug} <span aria-hidden="true">›</span>{" "}
          <span className="font-medium text-text">{t.island.overview}</span>
        </p>

        <button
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

      <div className="flex-1 overflow-y-auto p-4">
        {details.isPending ? (
          <p className="text-[13px] text-text-mute">{t.island.loading}</p>
        ) : details.isError || !details.data ? (
          <p className="text-[13px] text-text-mute">{t.island.notFound}</p>
        ) : (
          <>
            <h1 className="mb-4 text-lg font-medium text-text">{details.data.name}</h1>
            <IslandDetailsView island={details.data} t={t} />
          </>
        )}
      </div>
    </aside>
  );
}
