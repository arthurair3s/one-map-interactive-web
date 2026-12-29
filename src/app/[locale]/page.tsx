import type { Metadata } from "next";
import { isLocale } from "@/i18n/config";
import { pageMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;

  return isLocale(locale) ? pageMetadata(locale, "") : {};
}

// The map itself is rendered once, in the layout — see its doc comment. This page exists
// only so `/[locale]` resolves to a route at all.
export default function MapPage() {
  return null;
}
