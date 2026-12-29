import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { metadataOrDefault } from "@/lib/metadata";
import { getMap } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!isLocale(locale)) return {};

  return metadataOrDefault(async () => {
    const map = await getMap(locale);
    const island = map.find((item) => item.slug === slug);

    if (!island) return {};

    // Only the title: a link to it takes the title from here and the picture of the map from
    // opengraph-image.jpg, next to the layout. An `openGraph` of its own would drop that picture, and
    // the API's thumbnailUrl points to files that don't exist yet.
    return { title: `${island.name} — One Piece Interactive Map` };
  });
}

// The map + modal are rendered once, in the layout — ModalRouter reads this exact URL
// shape from the pathname and opens IslandModal for it. Not-found slugs are handled
// there too (IslandModal's own details.isError branch), not with a hard notFound() here
// — that keeps every navigation path (hard nav, soft nav, bad slug) rendering through the
// same component instead of two different "not found" experiences.
export default function IslandPage() {
  return null;
}
