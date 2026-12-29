/**
 * An `?arc=` value that doesn't match any known arc — a stale bookmark/browser-history
 * entry from before a reseed, a hand-edited URL — must not silently freeze downstream
 * `enabled: arcId !== null` queries forever (React Query has no "this will never resolve"
 * signal of its own; a disabled query just stays pending). Treating an unmatched value
 * the same as "no arc in the URL" lets the normal per-caller fallback take over instead.
 */
export function resolveArcOrder(requestedOrder: number | null, arcs: { globalOrder: number }[]) {
  if (requestedOrder === null) return null;
  return arcs.some((arc) => arc.globalOrder === requestedOrder) ? requestedOrder : null;
}

/**
 * The arc an island's content is read at: the journey's, from the URL, or the first one the island is known
 * in, so that a bare link gives nothing away (frontend-planning.md §2.1). `arcs` come in order. A place off
 * the route is known from before the first arc (0), so it's read at the first. Null when there's no such island.
 */
export function arcToRead<T extends { globalOrder: number }>(
  arcs: T[],
  requestedOrder: number | null,
  island: { firstAppearanceGlobalOrder: number } | undefined,
): T | null {
  const from = resolveArcOrder(requestedOrder, arcs) ?? island?.firstAppearanceGlobalOrder;
  return from === undefined ? null : (arcs.find((arc) => arc.globalOrder >= from) ?? null);
}
