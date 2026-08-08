import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n/I18nProvider";
import { getIslandDetails } from "@/services/wikiService";

/** arcId is required by RN08, so the query stays disabled until one is resolved. */
export function useIslandDetails(slug: string, arcId: number | null) {
  const { locale } = useI18n();

  return useQuery({
    queryKey: ["wiki", "island", locale, slug, arcId],
    queryFn: () => getIslandDetails(slug, arcId!, locale),
    enabled: arcId !== null,
  });
}
