import type { MetadataRoute } from "next";
import { defaultLocale, locales } from "@/i18n/config";
import { inEveryLanguage, SITE_URL } from "@/lib/site";
import { getMap } from "@/services/wikiService";

// Asked for a few times a day, and always up to date: an island is there as soon as the API has it. Made at
// build time, it would need the API then, and would miss what came after.
export const dynamic = "force-dynamic";

/**
 * The map and every island, in each language. Not the characters: the same one has a page in every island they
 * pass through, and those are found from the island itself. If the API is down this fails, which is right: a
 * search engine tries again later, while a short list would tell it that the islands are gone.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const islands = await getMap(defaultLocale);

  return ["", ...islands.map(({ slug }) => `/islands/${slug}`)].flatMap((path) => {
    const languages = Object.fromEntries(Object.entries(inEveryLanguage(path)).map(([language, page]) => [language, SITE_URL + page]));

    return locales.map((locale) => ({ url: `${SITE_URL}/${locale}${path}`, alternates: { languages } }));
  });
}
