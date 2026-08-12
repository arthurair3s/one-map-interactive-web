"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { IslandCharactersView } from "@/components/island/IslandCharactersView";
import { closeModal } from "@/components/shared/closeModal";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { ModalCloseButton } from "@/components/shared/ModalCloseButton";
import { ScrollArea } from "@/components/shared/ScrollArea";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { resolveArcOrder, useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * The characters screen, one level below the island overview in the same modal shell —
 * design-system.md §3.2's 3-level breadcrumb (island › characters › version). Reuses
 * useIslandDetails with the exact same (slug, arcId) as IslandModal, so TanStack Query
 * serves this from the same cache entry instead of a second network round-trip when the
 * reader came from the overview screen.
 */
export function IslandCharactersModal({ islandSlug }: { islandSlug: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { activeArcOrder } = useMapState();
  const arcs = useWikiArcs();
  const map = useWikiMap();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [search, setSearch] = useState("");

  // See IslandModal for why activeArcOrder goes through resolveArcOrder first, and
  // why `unresolved` exists below (a stale ?arc= or a bad slug must not hang forever).
  const arcList = arcs.data ?? [];
  const island = map.data?.find((item) => item.slug === islandSlug);
  const wantedOrder = resolveArcOrder(activeArcOrder, arcList) ?? island?.firstAppearanceGlobalOrder ?? null;
  const arcId = arcList.find((arc) => arc.globalOrder === wantedOrder)?.id ?? null;

  const details = useIslandDetails(islandSlug, arcId);
  const unresolved = !map.isPending && !arcs.isPending && arcId === null;

  const mapHref = `/${locale}${wantedOrder ? `?arc=${wantedOrder}` : ""}`;
  const close = () => closeModal(router, mapHref);

  // See IslandModal's doc comments on `close`/`closeFnRef`.
  const closeFnRef = useRef(close);
  useEffect(() => {
    closeFnRef.current = close;
  });

  useEffect(() => {
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFnRef.current();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[2px] animate-[scrim-in_280ms_var(--ease-out-soft)]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.island.characters}
        className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-panel animate-[modal-in_280ms_var(--ease-out-soft)]"
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <p className="truncate text-xs text-text-mute">
            {/* A real Link, not router.back(): jumps straight to the overview regardless
                of how many levels deep the reader drilled from here (design-system.md
                §3.2 — every breadcrumb segment jumps directly, not just one step back). */}
            <Link
              href={`/${locale}/islands/${islandSlug}${wantedOrder ? `?arc=${wantedOrder}` : ""}`}
              className="text-neutral-400 hover:text-primary-500"
            >
              {details.data?.name ?? islandSlug}
            </Link>{" "}
            <span aria-hidden="true">›</span>{" "}
            <span className="font-medium text-text">{t.island.characters}</span>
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
              <div className="mb-5 flex items-center justify-between gap-2">
                <h1 className="min-w-0 flex-1 truncate text-xl font-medium text-text">
                  {t.island.characters}
                </h1>
                {details.data.characters.length > 0 && (
                  <CollapsibleSearchField
                    value={search}
                    onChange={setSearch}
                    placeholder={t.island.searchCharacters}
                    ariaLabel={t.island.searchCharacters}
                  />
                )}
              </div>
              <IslandCharactersView
                characters={details.data.characters}
                search={search}
                t={t}
                islandSlug={islandSlug}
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
