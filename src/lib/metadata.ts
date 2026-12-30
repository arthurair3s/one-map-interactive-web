import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { arcToRead } from "@/lib/arcs";
import { inEveryLanguage } from "@/lib/site";
import { getArcs, getMap, isNotFound } from "@/services/wikiService";

/** The address answers, because the map is always there, but there's nothing of its own to be found. */
const NOTHING_HERE: Metadata = { robots: { index: false } };

/**
 * What a page tells search engines and link previews. Whatever it is, it says which address stands for it —
 * without `?arc=`, or each arc would be another page — and its twin in the other language. `build` adds what's
 * its own, and gives null when there's no such thing.
 *
 * None of it is worth the page: when the API fails, the site's own title is used, and the modal is the one to
 * tell what happened. Left alone, the error replaces the whole page, map included.
 */
export async function pageMetadata(locale: Locale, path: string, build: () => Promise<Metadata | null> = async () => ({})): Promise<Metadata> {
  const alternates = { canonical: `/${locale}${path}`, languages: inEveryLanguage(path) };

  try {
    const own = await build();
    return own ? { alternates, ...own } : NOTHING_HERE;
  } catch (error) {
    unstable_rethrow(error);
    return isNotFound(error) ? NOTHING_HERE : { alternates };
  }
}

/** An island and the arc it's first known in: what a bare link to it shows (arcToRead). */
export async function islandAtFirst(slug: string, locale: Locale) {
  const [map, arcs] = await Promise.all([getMap(locale), getArcs(locale)]);
  const island = map.find((item) => item.slug === slug);
  const arc = arcToRead(arcs, null, island);

  return island && arc ? { island, arc, arcs } : null;
}

/** As much of a text as a search result shows, without breaking a word. */
export function summary(text: string, limit = 160) {
  if (text.length <= limit) return text;

  const cut = text.slice(0, limit);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.–—-]+$/, "")}…`;
}
