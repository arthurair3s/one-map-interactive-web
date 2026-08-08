import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "@/i18n/config";

// Every page lives under /<locale>. A request without one gets redirected to the
// visitor's best match, so the locale is always visible and shareable in the URL.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );

  if (hasLocale) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${pickLocale(request)}${pathname === "/" ? "" : pathname}`;

  return NextResponse.redirect(url);
}

// Minimal Accept-Language parse: highest-quality tag we actually support, else the default.
function pickLocale(request: NextRequest): string {
  const header = request.headers.get("accept-language");

  if (!header) {
    return defaultLocale;
  }

  const preferred = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag.toLowerCase(), quality: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.quality - a.quality);

  for (const { tag } of preferred) {
    const base = tag.split("-")[0];
    const match = locales.find((locale) => locale === base);
    if (match) {
      return match;
    }
  }

  return defaultLocale;
}

export const config = {
  // Skip Next internals and anything with a file extension (models, images, favicon).
  matcher: ["/((?!_next|api|.*\\.).*)"],
};
