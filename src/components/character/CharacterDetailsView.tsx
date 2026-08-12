"use client";

import { useState } from "react";
import { Carousel } from "@/components/shared/Carousel";
import { CollapsibleSearchField } from "@/components/shared/CollapsibleSearchField";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Dictionary } from "@/i18n/dictionary";
import type { CharacterDetails, CharacterVersionDetails } from "@/types/wiki";

/** Carousel of every CharacterVersion reached so far (design-system.md §3.3), one card
 *  centred with a peek of its neighbours, real drag/swipe — see Carousel's own doc
 *  comment. Same component IslandCharactersView uses for its character list. */
export function CharacterDetailsView({ character, t }: { character: CharacterDetails; t: Dictionary }) {
  const [search, setSearch] = useState("");

  if (character.versions.length === 0) {
    return <p className="text-[13px] text-text-mute">{t.character.noVersions}</p>;
  }

  const query = search.trim().toLowerCase();
  const filtered = character.versions.filter(
    (version) =>
      version.alias.toLowerCase().includes(query) || version.epithet.toLowerCase().includes(query),
  );

  return (
    <div className="flex flex-col gap-4">
      <CollapsibleSearchField
        value={search}
        onChange={setSearch}
        placeholder={t.character.searchVersions}
        ariaLabel={t.character.searchVersions}
      />

      {filtered.length === 0 ? (
        <p className="text-[13px] text-text-mute">{t.carousel.noResults}</p>
      ) : (
        <Carousel
          items={filtered}
          getKey={(version) => version.id}
          // Default focus is the most recent version — where the character currently
          // stands for the reader, not the version they first met. Only matters on first
          // mount (search starts empty, so filtered === every version then) — Carousel's
          // own reInit effect takes over and resets to index 0 for any later filter change.
          startIndex={Math.max(filtered.length - 1, 0)}
          ariaLabel={t.character.versions}
          t={t}
          renderItem={(version, isFocused) => <VersionCard version={version} focused={isFocused} t={t} />}
        />
      )}
    </div>
  );
}

function VersionCard({
  version,
  focused,
  t,
}: {
  version: CharacterVersionDetails;
  focused: boolean;
  t: Dictionary;
}) {
  return (
    <div className="flex h-full flex-col items-center gap-2 rounded-lg border border-border bg-surface p-4 text-center">
      {version.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- placeholder portrait path from the seed, not a configured next/image domain yet.
        <img src={version.imageUrl} alt="" className="aspect-square w-full rounded-md object-cover" />
      )}

      <p className="text-center text-[13px] font-medium text-text">{version.alias}</p>
      {version.epithet && <p className="text-center text-xs text-text-mute italic">“{version.epithet}”</p>}

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <StatusBadge status={version.status} t={t} />
        {version.bounty !== null && (
          <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-medium text-accent-700 tabular-nums">
            ฿ {version.bounty.toLocaleString("en-US")}
          </span>
        )}
      </div>

      <p className="text-[11px] font-medium text-primary-600">{version.arcName}</p>

      {/* Only the focused card carries the description — same reasoning as before this
          became a real carousel: showing every neighbour's full text at once would be
          noise, and the description matters only for the version currently in view. */}
      {focused && (
        <p className="text-[13px] leading-relaxed text-text-soft">{version.description}</p>
      )}
    </div>
  );
}
