import { createContext } from "react";
import type * as THREE from "three";

/**
 * The arc the reader is at, by global order, for models that change along the story: the mark Luffy
 * paints on Laboon is only there from the arc he paints it in. Outside a provider nothing is held back.
 */
export const StoryArc = createContext(Infinity);

/** Pieces that show up later in the story, named by the export after the arc they start in: "from7". */
const LATER = /^from(\d+)$/;

/** Shows and hides the pieces of a model that depend on the arc. */
export function setArc(model: THREE.Object3D, arc: number) {
  model.traverse((piece) => {
    const since = piece.name.match(LATER)?.[1];
    if (since) piece.visible = arc >= Number(since);
  });
}
