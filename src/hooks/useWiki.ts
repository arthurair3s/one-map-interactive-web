import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n/I18nProvider";
import { getArcs, getMap } from "@/services/wikiService";

// Locale is part of every key: switching language must refetch, not reuse
// the previous language's cached copy.
export function useWikiMap() {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "map", locale],
    queryFn: () => getMap(locale),
  });
}

export function useWikiArcs() {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "arcs", locale],
    queryFn: () => getArcs(locale),
  });
}
