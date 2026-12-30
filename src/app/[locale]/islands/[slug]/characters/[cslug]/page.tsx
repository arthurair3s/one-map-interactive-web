import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { islandAtFirst, pageMetadata } from "@/lib/metadata";
import { getIslandDetails } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]/characters/[cslug]">): Promise<Metadata> {
  const { locale, slug, cslug } = await params;

  if (!isLocale(locale)) return {};

  return pageMetadata(locale, `/islands/${slug}/characters/${cslug}`, async () => {
    const found = await islandAtFirst(slug, locale);
    const last = found?.arcs.at(-1);
    if (!found || !last) return null;

    // The name comes from the island's own cast, at the last arc so everyone who is ever there is in it.
    // Asking for the character instead made each made-up address a request to the API, past the server's
    // copy, and all of them count against the one limit this server has there.
    const { characters } = await getIslandDetails(slug, last.id, locale);
    const character = characters.find((item) => item.slug === cslug);
    if (!character) return null;

    // Shared with the picture of the map, like the island (see its page): portraits aren't published.
    return { title: `${character.name} — One Piece Interactive Map` };
  });
}

// See islands/[slug]/page.tsx's doc comment — same reasoning, two levels deeper.
export default function CharacterPage() {
  return null;
}
