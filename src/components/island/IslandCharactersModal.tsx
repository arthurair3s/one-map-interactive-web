"use client";

import { useState } from "react";
import { IslandCharactersView } from "@/components/island/IslandCharactersView";
import { contentStatus, Modal, ModalContent, ModalTitle } from "@/components/shared/Modal";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { useIslandInStory } from "@/hooks/useIslandInStory";
import { useI18n } from "@/i18n/I18nProvider";

/** Who's on an island, one level below its overview. Asks for the same details with the same key, so
 *  whoever comes from there gets them from the cache. */
export function IslandCharactersModal({ islandSlug }: { islandSlug: string }) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const place = useIslandInStory(islandSlug);
  const details = useIslandDetails(islandSlug, place.arc?.id ?? null);

  // Never the slug: whoever writes a link would be writing the path.
  const name = details.data?.name ?? place.island?.name
    ?? (contentStatus(place, details) === "missing" ? t.island.notFoundTitle : t.island.title);

  return (
    <Modal
      label={t.island.characters}
      path={[
        { label: name, href: place.links.island },
        { label: t.island.characters },
      ]}
      closeHref={place.links.map}
    >
      <ModalContent place={place} details={details} loading={t.island.loading} notFound={t.island.notFound}>
        {({ characters }) => (
          <>
            <ModalTitle search={characters.length > 0 && { value: search, onChange: setSearch, label: t.island.searchCharacters }}>
              {t.island.characters}
            </ModalTitle>
            <IslandCharactersView
              characters={characters}
              search={search}
              t={t}
              islandSlug={islandSlug}
              locale={locale}
              activeArcOrder={place.arc?.globalOrder ?? null}
            />
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
