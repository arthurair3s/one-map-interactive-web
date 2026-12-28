import Link from "next/link";
import { IslandModelPreview } from "@/components/island/IslandModelPreview";
import type { Dictionary } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/config";
import type { EventSummary, IslandDetails } from "@/types/wiki";

/** Shared body for both ways an island is shown: the modal and the standalone page —
 *  and the standalone page renders the live map underneath (MapCanvasLoader) with the
 *  same modal on top, so `Link` below is always a same-tree soft nav, never a page that
 *  lacks the map to intercept into. Presentational only — no data fetching, no client
 *  hooks, so a Server Component can render it too (IslandModelPreview is the one child
 *  that needs the client, marked "use client" itself — that's enough, this component
 *  doesn't need to be). islandSlug/locale/activeArcOrder are plain props (not hooks) so
 *  this stays server-renderable — every caller already has these three values at hand. */
export function IslandDetailsView({
  island,
  modelUrl,
  t,
  islandSlug,
  locale,
  activeArcOrder,
}: {
  island: IslandDetails;
  modelUrl?: string | null;
  t: Dictionary;
  islandSlug: string;
  locale: Locale;
  activeArcOrder: number | null;
}) {
  const charactersHref = `/${locale}/islands/${islandSlug}/characters${
    activeArcOrder ? `?arc=${activeArcOrder}` : ""
  }`;
  // Nothing happens at a place the journey never sails to: what there is are things people tell, each in its
  // arc. Until then there's no "nothing happens here" to say, nor "nobody's here yet".
  const visited = island.onRoute;

  return (
    <div className="flex flex-col gap-6">
      <IslandModelPreview modelUrl={modelUrl} activeArcOrder={activeArcOrder} />

      <p className="text-[13px] leading-relaxed text-text-soft">{island.description}</p>

      {(visited || island.events.length > 0) && <section className="flex flex-col gap-3">
        <h2 className="text-[11px] font-medium tracking-[0.04em] text-text-mute uppercase">
          {visited ? t.island.events : t.island.told}
        </h2>

        {island.events.length === 0 ? (
          <p className="text-[13px] text-text-mute">{t.island.noEvents}</p>
        ) : (
          groupByArc(island.events).map((visit) => (
            <div key={visit.arcId} className="flex flex-col gap-3">
              <p className="text-[11px] font-medium text-primary-600">{visit.arcName}</p>

              <ol className="flex flex-col gap-3">
                {visit.events.map((event) => (
                  <li key={event.id} className="border-l-2 border-primary-300 pl-3">
                    <p className="text-[13px] font-medium text-text">{event.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-text-mute">
                      {event.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          ))
        )}
      </section>}

      {/* Characters get their own screen (design-system.md §3.2's 3-level breadcrumb:
          island › characters › version), not an inline section here — this is just the
          door to it, so the overview stays about the island itself. */}
      {island.characters.length === 0 ? visited && (
        <section className="flex flex-col gap-3">
          <h2 className="text-[11px] font-medium tracking-[0.04em] text-text-mute uppercase">
            {t.island.characters}
          </h2>
          <p className="text-[13px] text-text-mute">{t.island.noCharacters}</p>
        </section>
      ) : (
        <Link
          href={charactersHref}
          className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-[13px] font-medium text-text transition-colors duration-[120ms] hover:border-primary-300"
        >
          <span>{t.island.characters}</span>
          <span className="text-text-mute">{island.characters.length} →</span>
        </Link>
      )}
    </div>
  );
}

/** An island can be visited more than once, and RN09 sends every visit up to the active
 *  arc. The API already sorts by arcGlobalOrder, so grouping is a single pass — no sort
 *  here, which would risk disagreeing with the backend's ordering. */
function groupByArc(events: EventSummary[]) {
  const visits: { arcId: number; arcName: string; events: EventSummary[] }[] = [];

  for (const event of events) {
    const current = visits.at(-1);

    if (current?.arcId === event.arcId) {
      current.events.push(event);
    } else {
      visits.push({ arcId: event.arcId, arcName: event.arcName, events: [event] });
    }
  }

  return visits;
}
