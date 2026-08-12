"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { IslandDetailsView } from "@/components/island/IslandDetailsView";
import { closeModal } from "@/components/shared/closeModal";
import { ModalCloseButton } from "@/components/shared/ModalCloseButton";
import { ScrollArea } from "@/components/shared/ScrollArea";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { resolveArcOrder, useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Centred modal shown over the live map for an island route — see ModalRouter for how
 * that pairing works. The map never remounts under it; closing swaps the URL back to the
 * plain map, it doesn't navigate away from a page.
 *
 * The scrim covering the viewport is load-bearing, not decoration: it makes a second
 * island unclickable while this one is open, which is what keeps the history to a
 * single modal entry (see MapCanvas — one island at a time, by construction).
 */
export function IslandModal({ slug }: { slug: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { activeArcOrder } = useMapState();
  const arcs = useWikiArcs();
  const map = useWikiMap();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Whatever arc the journey is on; falling back to the island's first appearance
  // keeps a bare link spoiler-safe (frontend-planning.md §2.1). resolveArcOrder treats a
  // ?arc= that doesn't match any real arc (stale link, pre-reseed bookmark) the same as
  // no ?arc= at all, instead of it silently blocking arcId from ever resolving.
  const arcList = arcs.data ?? [];
  const mapItem = map.data?.find((item) => item.slug === slug);
  const wantedOrder = resolveArcOrder(activeArcOrder, arcList) ?? mapItem?.firstAppearanceGlobalOrder ?? null;
  const arcId = arcList.find((arc) => arc.globalOrder === wantedOrder)?.id ?? null;

  const details = useIslandDetails(slug, arcId);

  // Once map/arcs themselves have loaded, a still-unresolved arcId means the slug
  // genuinely doesn't match anything — not "still loading". Without this, a bad slug
  // would leave the query permanently disabled and the dialog stuck on a spinner
  // forever, since `details.isPending` never flips to an error on its own.
  const unresolved = !map.isPending && !arcs.isPending && arcId === null;

  const mapHref = `/${locale}${wantedOrder ? `?arc=${wantedOrder}` : ""}`;
  const close = () => closeModal(router, mapHref);

  // Read through a ref inside the effect below, instead of listing `close` as a
  // dependency: `close` is a new function every render (mapHref depends on data that
  // arrives async), and re-running the effect on every render would re-focus the close
  // button on every render too, yanking focus away from wherever the reader actually is.
  // The assignment itself has to happen in its own effect, not during render — refs
  // are read/write-during-effects-only in this codebase's stricter hooks lint rules.
  const closeFnRef = useRef(close);
  useEffect(() => {
    closeFnRef.current = close;
  });

  useEffect(() => {
    // Focus moves into the dialog so the keyboard isn't left behind on the map.
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFnRef.current();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      // mousedown, not click: a text selection that starts inside the card and
      // releases over the scrim would otherwise close the modal mid-drag.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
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

          <ModalCloseButton ref={closeRef} label={t.island.close} onClick={close} />
        </header>

        <ScrollArea className="flex-1 p-6">
          {details.isPending && !unresolved ? (
            <p className="text-[13px] text-text-mute">{t.island.loading}</p>
          ) : details.isError || unresolved || !details.data ? (
            <p className="text-[13px] text-text-mute">{t.island.notFound}</p>
          ) : (
            <>
              <h1 className="mb-5 text-xl font-medium text-text">{details.data.name}</h1>
              <IslandDetailsView
                island={details.data}
                modelUrl={mapItem?.modelUrl}
                t={t}
                islandSlug={slug}
                locale={locale}
                activeArcOrder={wantedOrder}
              />
            </>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
