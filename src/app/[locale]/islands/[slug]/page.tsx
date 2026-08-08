import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IslandDetailsView } from "@/components/island/IslandDetailsView";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getArcs, getIslandDetails, getMap } from "@/services/wikiService";

// Revalidate rather than rebuild: wiki content changes when the seed is redeployed,
// not per request.
export const revalidate = 300;

/** Resolves which arc to show. A link without ?arc lands on the island's first
 *  appearance, which is the spoiler-safe default for organic traffic. */
async function resolveArc(slug: string, locale: Locale, requestedOrder: number | null) {
  const [map, arcs] = await Promise.all([getMap(locale), getArcs(locale)]);
  const island = map.find((item) => item.slug === slug);

  if (!island) return null;

  const wantedOrder = requestedOrder ?? island.firstAppearanceGlobalOrder;
  const arc = arcs.find((candidate) => candidate.globalOrder === wantedOrder) ?? arcs[0];

  return arc ? { island, arcId: arc.id } : null;
}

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

export default async function IslandPage({
  params,
  searchParams,
}: PageProps<"/[locale]/islands/[slug]">) {
  const { locale, slug } = await params;

  if (!isLocale(locale)) notFound();

  const { arc } = await searchParams;
  const requested = Number(Array.isArray(arc) ? arc[0] : arc);
  const resolved = await resolveArc(slug, locale, Number.isFinite(requested) ? requested : null);

  if (!resolved) notFound();

  const t = getDictionary(locale);
  const island = await getIslandDetails(slug, resolved.arcId, locale);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-5 py-10">
      <Link
        href={`/${locale}?arc=${resolved.island.firstAppearanceGlobalOrder}&island=${slug}`}
        className="text-[13px] font-medium text-primary-500 hover:text-primary-600"
      >
        ← {t.island.viewOnMap}
      </Link>

      <h1 className="text-2xl font-semibold text-text">{island.name}</h1>

      <IslandDetailsView island={island} t={t} />
    </main>
  );
}
