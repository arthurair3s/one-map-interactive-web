import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { islandAtFirst, pageMetadata } from "@/lib/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]/characters">): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!isLocale(locale)) return {};

  return pageMetadata(locale, `/islands/${slug}/characters`, async () => {
    const found = await islandAtFirst(slug, locale);

    return found && { title: `${getDictionary(locale).island.characters} — ${found.island.name} — One Piece Interactive Map` };
  });
}

// See islands/[slug]/page.tsx's doc comment — same reasoning, one level deeper.
export default function IslandCharactersPage() {
  return null;
}
