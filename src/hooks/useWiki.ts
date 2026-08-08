import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n/I18nProvider";
import { getArcs, getMap, getSagas } from "@/services/wikiService";

// Locale is part of every key: switching language must refetch, not reuse
// the previous language's cached copy.
export function useWikiMap() {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "map", locale],
    queryFn: () => getMap(locale),
  });
}

export function useWikiArcs(sagaId?: number) {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "arcs", locale, sagaId ?? null],
    queryFn: () => getArcs(locale, sagaId),
  });
}

export function useWikiSagas() {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "sagas", locale],
    queryFn: () => getSagas(locale),
  });
}
