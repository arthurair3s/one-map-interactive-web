"use client";

import { useState } from "react";
import { CharacterDetailsView } from "@/components/character/CharacterDetailsView";
import { contentStatus, Modal, ModalContent, ModalTitle } from "@/components/shared/Modal";
import { useCharacterDetails } from "@/hooks/useCharacterDetails";
import { useIslandInStory } from "@/hooks/useIslandInStory";
import { useI18n } from "@/i18n/I18nProvider";

/** A character, the deepest screen. Read at the same arc as the island it was reached through: a character
 *  has no address of its own, so there's no "first appearance" of theirs to work out. */
export function CharacterModal({ islandSlug, characterSlug }: { islandSlug: string; characterSlug: string }) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const place = useIslandInStory(islandSlug);
  const details = useCharacterDetails(characterSlug, place.arc?.id ?? null);
  // Never the slug, here or in the path: whoever writes a link would be writing the heading.
  const name = details.data?.name
    ?? (contentStatus(place, details) === "missing" ? t.character.notFoundTitle : t.character.title);

  return (
    <Modal
      label={name}
      path={[
        { label: place.island?.name ?? t.island.title, href: place.links.island },
        { label: t.island.characters, href: place.links.characters },
        { label: name },
      ]}
      closeHref={place.links.map}
    >
      <ModalContent place={place} details={details} loading={t.character.loading} notFound={t.character.notFound}>
        {(character) => (
          <>
            <ModalTitle search={character.versions.length > 0 && { value: search, onChange: setSearch, label: t.character.searchVersions }}>
              {character.name}
            </ModalTitle>
            <CharacterDetailsView character={character} search={search} locale={locale} t={t} />
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
