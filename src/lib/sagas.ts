import type { WikiArc } from "@/types/wiki";

export interface TimelineSaga {
  id: number;
  name: string;
  slug: string;
  order: number;
  /** Smallest globalOrder among this saga's arcs. */
  startGlobalOrder: number;
  /** Largest globalOrder among this saga's arcs — what selecting this saga sets on the map. */
  endGlobalOrder: number;
}

/**
 * Groups flat arcs from GET /wiki/arcs into chronological sagas for the timeline.
 * Selecting a saga jumps to its final arc (`endGlobalOrder`) so the whole saga is
 * revealed while keeping subsequent sagas under spoiler clouds.
 */
export function groupSagas(arcs: WikiArc[]): TimelineSaga[] {
  if (arcs.length === 0) return [];

  const bySaga = new Map<number, TimelineSaga>();

  for (const arc of arcs) {
    const existing = bySaga.get(arc.sagaId);
    if (!existing) {
      bySaga.set(arc.sagaId, {
        id: arc.sagaId,
        name: arc.sagaName,
        slug: arc.sagaSlug,
        order: arc.sagaOrder,
        startGlobalOrder: arc.globalOrder,
        endGlobalOrder: arc.globalOrder,
      });
      continue;
    }

    existing.startGlobalOrder = Math.min(existing.startGlobalOrder, arc.globalOrder);
    existing.endGlobalOrder = Math.max(existing.endGlobalOrder, arc.globalOrder);
  }

  return [...bySaga.values()].sort((a, b) => a.order - b.order);
}

/**
 * Finds the saga index that contains `activeArcOrder`.
 * Handles gaps inside a saga (e.g. unseeded intermediate arcs) and clamps values
 * outside the first/last saga cleanly. Returns -1 when `sagas` is empty.
 */
export function sagaIndexForArc(sagas: TimelineSaga[], activeArcOrder: number): number {
  if (sagas.length === 0) return -1;

  const exact = sagas.findIndex(
    (saga) => activeArcOrder >= saga.startGlobalOrder && activeArcOrder <= saga.endGlobalOrder,
  );
  if (exact >= 0) return exact;

  for (let index = sagas.length - 1; index >= 0; index -= 1) {
    if (sagas[index].startGlobalOrder <= activeArcOrder) return index;
  }

  return 0;
}
