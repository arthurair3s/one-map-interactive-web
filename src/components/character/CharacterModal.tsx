"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CharacterDetailsView } from "@/components/character/CharacterDetailsView";
import { closeModal } from "@/components/shared/closeModal";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { ModalCloseButton } from "@/components/shared/ModalCloseButton";
import { ScrollArea } from "@/components/shared/ScrollArea";
import { useCharacterDetails } from "@/hooks/useCharacterDetails";
import { resolveArcOrder, useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";

/**
 * Nested modal shown when a character route is intercepted from within an already-open
 * island modal — same shell/scrim/close/Esc mechanics as IslandModal, one level deeper.
 * arcId is resolved exactly like IslandModal does, off the SAME parent island — a
 * character is only reachable through an island in this URL scheme, so there's no
 * separate "character's own first appearance" concept to compute.
 */
export function CharacterModal({
  islandSlug,
  characterSlug,
}: {
  islandSlug: string;
  characterSlug: string;
}) {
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

  const details = useCharacterDetails(characterSlug, arcId);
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
        aria-label={details.data?.name ?? t.character.loading}
        className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-panel animate-[modal-in_280ms_var(--ease-out-soft)]"
      >
        <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <p className="truncate text-xs text-text-mute">
            {/* Real Links, not router.back(): each segment jumps straight to that level
                regardless of how many steps deep the reader is (design-system.md §3.2 —
                a breadcrumb, not just a "one step back" control). */}
            <Link
              href={`/${locale}/islands/${islandSlug}${wantedOrder ? `?arc=${wantedOrder}` : ""}`}
              className="text-neutral-400 hover:text-primary-500"
            >
              {island?.name ?? islandSlug}
            </Link>{" "}
            <span aria-hidden="true">›</span>{" "}
            <Link
              href={`/${locale}/islands/${islandSlug}/characters${wantedOrder ? `?arc=${wantedOrder}` : ""}`}
              className="text-neutral-400 hover:text-primary-500"
            >
              {t.island.characters}
            </Link>{" "}
            <span aria-hidden="true">›</span>{" "}
            <span className="font-medium text-text">
              {details.data?.name ?? characterSlug}
            </span>
          </p>

          <ModalCloseButton ref={closeRef} label={t.character.close} onClick={close} />
        </header>

        <ScrollArea className="flex-1 p-6">
          {details.isPending && !unresolved ? (
            <p className="text-[13px] text-text-mute">{t.character.loading}</p>
          ) : details.isError || unresolved || !details.data ? (
            <p className="text-[13px] text-text-mute">{t.character.notFound}</p>
          ) : (
            <>
              <div className="mb-5 flex items-center justify-between gap-2">
                <h1 className="min-w-0 flex-1 truncate text-xl font-medium text-text">
                  {details.data.name}
                </h1>
                {details.data.versions.length > 0 && (
                  <CollapsibleSearchField
                    value={search}
                    onChange={setSearch}
                    placeholder={t.character.searchVersions}
                    ariaLabel={t.character.searchVersions}
                  />
                )}
              </div>
              <CharacterDetailsView character={details.data} search={search} t={t} />
            </>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
