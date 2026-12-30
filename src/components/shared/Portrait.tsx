"use client";

import Image from "next/image";
import { useState } from "react";
import type { Dictionary } from "@/i18n/dictionary";
import type { ImageCredit } from "@/types/wiki";

/** The source address comes from the database: only a web address becomes a link, never `javascript:` and
 *  the like. */
function isWebAddress(url: string) {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/** Character thumbnail with its credit line (design-system.md §3.4). Lazy and resized by
 *  next/image, so the browser only ever gets a card-sized file. An empty `src` or a file
 *  that fails to load gives way to a plain "no image" area of the same size, which keeps
 *  the cards of a carousel aligned.
 *
 *  `linkSource` is off by default because a list card is already one big link, and an
 *  anchor can't live inside another. */
export function Portrait({
  src,
  credit,
  linkSource = false,
  t,
}: {
  src: string;
  credit: ImageCredit | null;
  linkSource?: boolean;
  t: Dictionary;
}) {
  // Remembers which file failed rather than a plain flag: a new src gets its own chance.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || src === failedSrc) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-md bg-ground text-[11px] text-text-soft">
        {t.character.noImage}
      </div>
    );
  }

  const holder = credit && [credit.holder, credit.license].filter(Boolean).join(" · ");

  return (
    <figure className="flex w-full flex-col gap-1">
      <Image
        src={src}
        alt=""
        width={240}
        height={240}
        // Only this site's own files go through the optimizer; other hosts would each need
        // an entry in next.config.ts.
        unoptimized={!src.startsWith("/")}
        onError={() => setFailedSrc(src)}
        className="aspect-square w-full rounded-md object-cover"
      />
      {credit && (
        <figcaption className="text-[10px] leading-tight text-text-soft">
          {linkSource && credit.sourceUrl && isWebAddress(credit.sourceUrl) ? (
            <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
              {holder}
            </a>
          ) : (
            holder
          )}
        </figcaption>
      )}
    </figure>
  );
}
