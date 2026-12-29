import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { metadataOrDefault } from "@/lib/metadata";
import { getMap } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]/characters">): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!isLocale(locale)) return {};

  return metadataOrDefault(async () => {
    const map = await getMap(locale);
    const island = map.find((item) => item.slug === slug);

    if (!island) return {};

    const t = getDictionary(locale);

    return { title: `${t.island.characters} — ${island.name} — One Piece Interactive Map` };
  });
}

// See islands/[slug]/page.tsx's doc comment — same reasoning, one level deeper.
export default function IslandCharactersPage() {
  return null;
}
