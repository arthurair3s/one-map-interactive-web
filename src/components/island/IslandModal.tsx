"use client";

import { IslandDetailsView } from "@/components/island/IslandDetailsView";
import { contentStatus, Modal, ModalContent } from "@/components/shared/Modal";
import { useIslandDetails } from "@/hooks/useIslandDetails";
import { useIslandInStory } from "@/hooks/useIslandInStory";
import { useI18n } from "@/i18n/I18nProvider";

/** The first screen of an island: the place itself. */
export function IslandModal({ slug }: { slug: string }) {
  const { t, locale } = useI18n();
  const place = useIslandInStory(slug);
  const details = useIslandDetails(slug, place.arc?.id ?? null);
  // Never the slug: whoever writes a link would be writing the heading.
  const name = details.data?.name ?? place.island?.name
    ?? (contentStatus(place, details) === "missing" ? t.island.notFoundTitle : t.island.title);

  return (
    <Modal label={name} path={[{ label: name }, { label: t.island.overview }]} closeHref={place.links.map}>
      <ModalContent place={place} details={details} loading={t.island.loading} notFound={t.island.notFound}>
        {(island) => (
          <>
            <h1 className="mb-5 text-xl font-medium text-text">{island.name}</h1>
            <IslandDetailsView
              island={island}
              modelUrl={place.island?.modelUrl}
              t={t}
              islandSlug={slug}
              locale={locale}
              activeArcOrder={place.arc?.globalOrder ?? null}
            />
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
