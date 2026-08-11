"use client";

import { useState } from "react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { Dictionary } from "@/i18n/dictionary";
import type { CharacterDetails, CharacterVersionDetails } from "@/types/wiki";

/** Carousel of every CharacterVersion reached so far (design-system.md §3.3): center item
 *  in focus, neighbours scaled down and faded. Needs local state for the focused index, so
 *  unlike IslandDetailsView this can't stay a pure server-renderable component. */
export function CharacterDetailsView({ character, t }: { character: CharacterDetails; t: Dictionary }) {
  // Default focus is the most recent version — where the character currently stands for
  // the reader, not the version they first met.
  const [index, setIndex] = useState(Math.max(character.versions.length - 1, 0));

  if (character.versions.length === 0) {
    return <p className="text-[13px] text-text-mute">{t.character.noVersions}</p>;
  }

  const current = character.versions[index];
  const previous = index > 0 ? character.versions[index - 1] : null;
  const next = index < character.versions.length - 1 ? character.versions[index + 1] : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-center gap-1">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          disabled={!previous}
          aria-label={t.character.previousVersion}
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-text-mute transition-colors duration-[120ms] hover:text-text disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronIcon direction="left" />
        </button>

        <div className="flex flex-1 items-center justify-center gap-3">
          {previous && <VersionCard version={previous} focused={false} t={t} />}
          <VersionCard version={current} focused t={t} />
          {next && <VersionCard version={next} focused={false} t={t} />}
        </div>

        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(i + 1, character.versions.length - 1))}
          disabled={!next}
          aria-label={t.character.nextVersion}
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-text-mute transition-colors duration-[120ms] hover:text-text disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronIcon direction="right" />
        </button>
      </div>

      <p className="text-center text-[13px] leading-relaxed text-text-soft">{current.description}</p>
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
    <div
      className={`flex w-40 shrink-0 flex-col items-center gap-2 rounded-lg border border-border bg-surface p-4 transition-[transform,opacity] duration-150 ${
        focused ? "scale-100 opacity-100" : "scale-[0.85] opacity-40"
      }`}
    >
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
    </div>
  );
}

// Hand-drawn, same as every other icon in this project (ZoomControls, ModalCloseButton)
// — no icon library dependency for two chevrons.
function ChevronIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {direction === "left" ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  );
}
