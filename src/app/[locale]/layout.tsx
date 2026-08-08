import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "One Piece Interactive Map",
  description: "An interactive 3D map exploring the world of One Piece, arc by arc.",
};

// This is the root layout: [locale] sits above it, which is what makes the
// locale a root param available anywhere without prop drilling.
// `panel` is the @panel parallel slot: it renders the island slide-over over
// `children` (the map) without unmounting it.
export default async function LocaleLayout({ children, panel, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <html lang={locale} className="h-full">
      <body className="h-full">
        <Providers locale={locale} t={getDictionary(locale)}>
          {children}
          {panel}
        </Providers>
      </body>
    </html>
  );
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
