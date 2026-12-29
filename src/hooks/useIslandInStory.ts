"use client";

import { useMapState } from "@/hooks/useMapState";
import { useWikiArcs, useWikiMap } from "@/hooks/useWiki";
import { useI18n } from "@/i18n/I18nProvider";
import { arcToRead } from "@/lib/arcs";

/** What every screen of the modal needs to know about its island: which arc to read it at, and the
 *  addresses of the screens around it, which carry that arc along. */
export function useIslandInStory(slug: string) {
  const { locale } = useI18n();
  const { activeArcOrder } = useMapState();
  const arcs = useWikiArcs();
  const map = useWikiMap();

  const island = map.data?.find((item) => item.slug === slug);
  const arc = arcToRead(arcs.data ?? [], activeArcOrder, island);
  const query = arc ? `?arc=${arc.globalOrder}` : "";
  const place = `/${locale}/islands/${slug}`;

  return {
    island,
    arc,
    links: { map: `/${locale}${query}`, island: `${place}${query}`, characters: `${place}/characters${query}` },
    /** Of this much only. "missing" is for good: without an arc the content is never asked for, so nobody
     *  else would say that there's no such island. */
    status: map.isError || arcs.isError ? "failed" : map.isPending || arcs.isPending ? "loading" : arc ? "ready" : "missing",
  } as const;
}

export type IslandInStory = ReturnType<typeof useIslandInStory>;
