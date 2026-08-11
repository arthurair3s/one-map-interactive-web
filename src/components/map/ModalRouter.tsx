"use client";

import { usePathname } from "next/navigation";
import { CharacterModal } from "@/components/character/CharacterModal";
import { IslandCharactersModal } from "@/components/island/IslandCharactersModal";
import { IslandModal } from "@/components/island/IslandModal";

// /<locale>/islands/<slug>[/characters[/<cslug>]]
const ISLAND_ROUTE = /^\/[^/]+\/islands\/([^/]+)(?:\/characters(?:\/([^/]+))?)?\/?$/;

/**
 * Decides which modal (if any) sits over the map, purely from the current pathname —
 * not from Next's Parallel/Intercepting Routes. That mechanism was tried first and hit
 * two real bugs baked into how it works: closing via router.push()/replace() updates the
 * address bar but leaves the `@modal` slot's DOM mounted (only a genuine history pop —
 * router.back() or a real back-button press — reliably clears it), and a modal embedded
 * in a hard-loaded standalone page's `children` never unmounts on a soft nav to another
 * intercepted route, because interception only ever swaps `@modal`, never `children` —
 * so the old and new modal both end up on screen at once. Both are structural properties
 * of the feature, not something a config flag fixes.
 *
 * Reading `usePathname()` here instead sidesteps both: the map (rendered once, in the
 * layout, and never remounted by any of this) and this router are the same on every
 * navigation — hard refresh, direct link, Link clicks, or the browser's own back/forward
 * — because they all funnel through the exact same `pathname` state. Whichever modal
 * matches is the only one ever mounted; there's no second slot to fall out of sync with.
 */
export function ModalRouter() {
  const pathname = usePathname();
  const match = pathname.match(ISLAND_ROUTE);

  if (!match) return null;

  const [, slug, cslug] = match;
  const isCharactersRoute = pathname.includes("/characters");

  if (cslug) return <CharacterModal islandSlug={slug} characterSlug={cslug} />;
  if (isCharactersRoute) return <IslandCharactersModal islandSlug={slug} />;
  return <IslandModal slug={slug} />;
}
