import { useQuery } from "@tanstack/react-query";
import { getMap } from "@/services/wikiService";

export function useWikiMap() {
  return useQuery({
    queryKey: ["wiki", "map"],
    queryFn: getMap,
  });
}
