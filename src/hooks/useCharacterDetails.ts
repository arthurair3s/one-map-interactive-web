import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n/I18nProvider";
import { getCharacterDetails } from "@/services/wikiService";

/** arcId is required by RN08, so the query stays disabled until one is resolved. */
export function useCharacterDetails(slug: string, arcId: number | null) {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "character", locale, slug, arcId],
    queryFn: () => getCharacterDetails(slug, arcId!, locale),
    enabled: arcId !== null,
  });
}
