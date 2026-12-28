import type { Locale } from "@/i18n/config";
import data from "./scenery.json";

/**
 * Lands on the map that the story never visits: relief and vegetation, so the sea doesn't look
 * empty. There from the first arc, and never under clouds: with nothing to tell, there's nothing to
 * spoil. No page, no click — unlike a Terrain, which carries places of the story. The ones that
 * exist in the work do get their name on the sea.
 * scenery.json is written by 3d/pipeline.py in the docs repo; don't edit it by hand.
 */
export interface Scenery {
  slug: string;
  modelPath: string;
  position: [number, number, number];
  /** The ground it takes up, as boxes: names would rather hang over open sea. */
  lands: { x: number; z: number; width: number; depth: number }[];
  names: { slug: string; name: Record<Locale, string>; x: number; z: number }[];
}

export const SCENERY = data as Scenery[];
