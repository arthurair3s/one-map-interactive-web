import { locales, type Locale } from "@/i18n/config";

/** Where the site lives, for what has to be a whole address: search engines and link previews. Vercel says
 *  it, own domain or not, in previews too: only production is meant to be found. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : `http://localhost:${process.env.PORT ?? 3000}`;

/** The same page in each language, `path` being what comes after it. With none in the address the visitor is
 *  taken to theirs (proxy.ts): that's the one for whoever speaks neither. */
export const inEveryLanguage = (path: string) => ({
  ...(Object.fromEntries(locales.map((locale) => [locale, `/${locale}${path}`])) as Record<Locale, string>),
  "x-default": path || "/",
});
