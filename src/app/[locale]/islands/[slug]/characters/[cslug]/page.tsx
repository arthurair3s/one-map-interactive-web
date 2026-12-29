import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { islandAtFirst, pageMetadata } from "@/lib/metadata";
import { getCharacterDetails } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]/characters/[cslug]">): Promise<Metadata> {
  const { locale, slug, cslug } = await params;

  if (!isLocale(locale)) return {};

  return pageMetadata(locale, `/islands/${slug}/characters/${cslug}`, async () => {
    const found = await islandAtFirst(slug, locale);
    if (!found) return null;

    const { name } = await getCharacterDetails(cslug, found.arc.id, locale);

    // Shared with the picture of the map, like the island (see its page): portraits aren't published.
    return { title: `${name} — One Piece Interactive Map` };
  });
}

// See islands/[slug]/page.tsx's doc comment — same reasoning, two levels deeper.
export default function CharacterPage() {
  return null;
}
