import type { Dictionary } from "@/i18n/dictionary";
import type { EventSummary, IslandDetails } from "@/types/wiki";

/** Shared body for both ways an island is shown: the slide-over panel and the
 *  standalone page. Presentational only — no data fetching, no client hooks,
 *  so a Server Component can render it too. */
export function IslandDetailsView({ island, t }: { island: IslandDetails; t: Dictionary }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex h-28 items-center justify-center rounded-md bg-gradient-to-br from-primary-100 to-primary-300 text-[11px] font-medium text-primary-700">
        {t.island.model3d}
      </div>

      <p className="text-[13px] leading-relaxed text-text-soft">{island.description}</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-[11px] font-medium tracking-[0.04em] text-text-mute uppercase">
          {t.island.events}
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
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[11px] font-medium tracking-[0.04em] text-text-mute uppercase">
          {t.island.characters}
        </h2>

        {island.characters.length === 0 ? (
          <p className="text-[13px] text-text-mute">{t.island.noCharacters}</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {island.characters.map((character) => (
              <li
                key={character.characterId}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-border pb-2.5 last:border-b-0"
              >
                <span className="text-[13px] font-medium text-text">{character.name}</span>
                {character.epithet && (
                  <span className="text-xs text-text-mute italic">“{character.epithet}”</span>
                )}
                <span className="ml-auto flex gap-1.5">
                  <StatusBadge status={character.status} />
                  {character.bounty !== null && (
                    <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-medium text-accent-700 tabular-nums">
                      ฿ {character.bounty.toLocaleString("en-US")}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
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

// Status comes from a closed backend enum and is deliberately not translated there
// (backend-planning.md §9.1) — the colour mapping is a frontend concern.
function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "Alive"
      ? "bg-success-bg text-success"
      : status === "Deceased"
        ? "bg-danger-bg text-danger"
        : "bg-warning-bg text-warning";

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tone}`}>{status}</span>
  );
}
