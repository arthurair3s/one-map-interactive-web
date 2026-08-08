import type { Locale } from "@/i18n/config";
import en from "@/i18n/dictionaries/en.json";
import pt from "@/i18n/dictionaries/pt.json";

// en is the source of truth for the shape — every other locale must match it,
// so a missing key becomes a type error instead of a blank label at runtime.
export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { en, pt };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
