import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { islandAtFirst, pageMetadata, summary } from "@/lib/metadata";
import { getIslandDetails } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!isLocale(locale)) return {};

  return pageMetadata(locale, `/islands/${slug}`, async () => {
    const found = await islandAtFirst(slug, locale);
    if (!found) return null;

    const { name, description } = await getIslandDetails(slug, found.arc.id, locale);

    // Nothing about link previews: they take the title and the text from here, and the picture of the map
    // from opengraph-image.jpg, next to the layout. An `openGraph` of its own would drop that picture, and
    // the API's thumbnailUrl points to files that don't exist yet.
    return { title: `${name} — One Piece Interactive Map`, description: summary(description) };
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
