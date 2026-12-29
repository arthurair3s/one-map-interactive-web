import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { ModalRouter } from "@/components/map/ModalRouter";
import { MapCanvasLoader } from "@/components/map/MapCanvasLoader";
import { ThemeKeeper } from "@/components/ui/ThemeKeeper";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "One Piece Interactive Map",
  description: "An interactive 3D map exploring the world of One Piece, arc by arc.",
};

// This is the root layout: [locale] sits above it, which is what makes the
// locale a root param available anywhere without prop drilling.
//
// The map is rendered exactly once, here — never inside a route's own page.tsx — so it's
// the same instance (WebGL context preserved) across every navigation among `/`,
// `/islands/[slug]`, `/islands/[slug]/characters` and `/islands/[slug]/characters/[cslug]`.
// ModalRouter decides which modal (if any) sits on top, from the pathname alone — see its
// own doc comment for why that replaced Next's Parallel/Intercepting Routes for this.
// `children` still renders (a route's page.tsx can 404 or otherwise need it), but the
// four routes above return no visible body of their own — this layout owns the screen.
export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return (
    // The theme is written on <html> before React gets here (ThemeKeeper).
    <html lang={locale} className="h-full" suppressHydrationWarning>
      <body className="h-full">
        <ThemeKeeper />
        <Providers locale={locale} t={getDictionary(locale)}>
          <main className="relative h-dvh w-full overflow-hidden">
            <MapCanvasLoader />
            <ModalRouter />
          </main>
          {children}
        </Providers>
      </body>
    </html>
  );
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
