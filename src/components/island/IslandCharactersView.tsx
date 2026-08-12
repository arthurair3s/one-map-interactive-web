"use client";

import Link from "next/link";
import { useState } from "react";
import { Carousel } from "@/components/shared/Carousel";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import type { CharacterAppearance } from "@/types/wiki";

/** Its own screen (design-system.md §3.2's 3-level breadcrumb: island › characters ›
 *  version) — not inlined into the island's overview. One card centred with a peek of
 *  its neighbours, real drag/swipe (Carousel) — same component CharacterDetailsView uses
 *  for its version list, deliberately, not a coincidence of similar code. Needs local
 *  state for the search filter, so unlike before this can no longer stay a pure
 *  server-renderable component (see IslandDetailsView, still presentational-only). */
export function IslandCharactersView({
  characters,
  t,
  islandSlug,
  locale,
  activeArcOrder,
}: {
  characters: CharacterAppearance[];
  t: Dictionary;
  islandSlug: string;
  locale: Locale;
  activeArcOrder: number | null;
}) {
  const [search, setSearch] = useState("");

  if (characters.length === 0) {
    return <p className="text-[13px] text-text-mute">{t.island.noCharacters}</p>;
  }

  // Filters the carousel down to matches, not just jumping focus to the first one — the
  // user's explicit call, over a "jump to first match, keep the rest" search.
  const query = search.trim().toLowerCase();
  const filtered = characters.filter(
    (character) =>
      character.name.toLowerCase().includes(query) ||
      character.epithet.toLowerCase().includes(query),
  );

  return (
    <div className="flex flex-col gap-4">
      <CollapsibleSearchField
        value={search}
        onChange={setSearch}
        placeholder={t.island.searchCharacters}
        ariaLabel={t.island.searchCharacters}
      />

      {filtered.length === 0 ? (
        <p className="text-[13px] text-text-mute">{t.carousel.noResults}</p>
      ) : (
        <Carousel
          items={filtered}
          getKey={(character) => character.characterId}
          ariaLabel={t.island.characters}
          t={t}
          renderItem={(character) => {
            const href = `/${locale}/islands/${islandSlug}/characters/${character.slug}${
              activeArcOrder ? `?arc=${activeArcOrder}` : ""
            }`;

            return (
              <Link
                href={href}
                className="flex h-full flex-col items-center gap-2 rounded-lg border border-border bg-surface p-4 text-center transition-colors duration-[120ms] hover:border-primary-300"
              >
                {character.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- placeholder portrait path from the seed, not a configured next/image domain yet.
                  <img
                    src={character.imageUrl}
                    alt=""
                    className="aspect-square w-full rounded-md object-cover"
                  />
                )}

                <p className="text-[13px] font-medium text-text">{character.name}</p>
                {character.epithet && (
                  <p className="text-xs text-text-mute italic">“{character.epithet}”</p>
                )}

                <span className="flex flex-wrap items-center justify-center gap-1.5">
                  <StatusBadge status={character.status} t={t} />
                  {character.bounty !== null && (
                    <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-medium text-accent-700 tabular-nums">
                      ฿ {character.bounty.toLocaleString("en-US")}
                    </span>
                  )}
                </span>

                <span className="mt-auto pt-1 text-[11px] font-medium text-primary-500">
                  {t.character.viewVersions}
                </span>
              </Link>
            );
          }}
        />
      )}
    </div>
  );
}
