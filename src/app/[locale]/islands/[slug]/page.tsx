import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { getMap } from "@/services/wikiService";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/islands/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!isLocale(locale)) return {};

  const map = await getMap(locale);
  const island = map.find((item) => item.slug === slug);

  if (!island) return {};

  return {
    title: `${island.name} — One Piece Interactive Map`,
    openGraph: {
      title: island.name,
      // The island's own artwork, already on the entity — no runtime image generation.
      images: island.thumbnailUrl ? [island.thumbnailUrl] : undefined,
    },
  };
}

// The map + modal are rendered once, in the layout — ModalRouter reads this exact URL
// shape from the pathname and opens IslandModal for it. Not-found slugs are handled
// there too (IslandModal's own details.isError branch), not with a hard notFound() here
// — that keeps every navigation path (hard nav, soft nav, bad slug) rendering through the
// same component instead of two different "not found" experiences.
export default function IslandPage() {
  return null;
}
