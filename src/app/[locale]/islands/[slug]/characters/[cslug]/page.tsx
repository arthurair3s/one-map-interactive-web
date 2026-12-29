import type { Metadata } from "next";
import { isLocale, type Locale } from "@/i18n/config";
import { metadataOrDefault } from "@/lib/metadata";
import { getArcs, getCharacterDetails, getMap } from "@/services/wikiService";

/** Resolves which arc to read the character's name at — off the parent island's first
 *  appearance, the same spoiler-safe default CharacterModal falls back to on the client
 *  when the URL carries no `?arc=` (frontend-planning.md §2.1). Metadata-only; the page
 *  itself renders nothing (see doc comment below). */
async function resolveArc(islandSlug: string, locale: Locale) {
  const [map, arcs] = await Promise.all([getMap(locale), getArcs(locale)]);
  const island = map.find((item) => item.slug === islandSlug);

  if (!island) return null;

  const arc =
    arcs.find((candidate) => candidate.globalOrder === island.firstAppearanceGlobalOrder) ?? arcs[0];

  return arc ? { island, arcId: arc.id } : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]/characters/[cslug]">): Promise<Metadata> {
  const { locale, slug, cslug } = await params;

  if (!isLocale(locale)) return {};

  return metadataOrDefault(async () => {
    const resolved = await resolveArc(slug, locale);
    if (!resolved) return {};

    const { name } = await getCharacterDetails(cslug, resolved.arcId, locale);

    // Shared with the picture of the map, like the island (see its page): portraits aren't published.
    return { title: `${name} — One Piece Interactive Map` };
  });
}

// See islands/[slug]/page.tsx's doc comment — same reasoning, two levels deeper.
export default function CharacterPage() {
  return null;
}
