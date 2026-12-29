import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";

/** A title isn't worth the page: when what it says can't be fetched, the site's own is used, and the
 *  modal is the one to tell what happened. Left alone, the error replaces the whole page, map included. */
export async function metadataOrDefault(build: () => Promise<Metadata>): Promise<Metadata> {
  try {
    return await build();
  } catch (error) {
    unstable_rethrow(error);
    return {};
  }
}
