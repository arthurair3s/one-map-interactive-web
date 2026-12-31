import { useSyncExternalStore } from "react";
import { FOV_DEG } from "@/hooks/useMapCamera";
import { CAMERA_DISTANCE, TILT, type CameraTarget } from "./IsometricCamera";
import { DEPTH, toMapY, type LabelSpot } from "./labelPlacement";

/**
 * What to download, and when. Every model has a basic version and a detailed one, some 170 files in all, and
 * only a few of them matter to who has just arrived (docs/performance.md, in the docs repo):
 *
 * - The basic ones come in two waves. First, what the reader sees: the places they know, and the edges of the
 *   map. Then what lies under clouds, and the scenery.
 * - A detailed one only comes for a place that's big enough on screen to show the difference.
 */

/** On the smaller side of this, in CSS pixels, a place looks the same in both versions: the largest piece
 *  that the basic one leaves out would be some 8 pixels wide. On a low screen, like a phone lying down, a fraction of
 *  its height instead: less than what a place takes when the camera flies to it (FOCUS, useMapCamera.ts). */
const DETAIL_PIXELS = 150;
const DETAIL_SHARE = 0.2;
export const detailPixels = (height: number) => Math.min(DETAIL_PIXELS, height * DETAIL_SHARE);
/** How far off the screen a place still counts as being on it, as a fraction of the screen. */
export const VIEW_MARGIN = 0.25;

/** A model on the map. */
export interface ModelPlace {
  path: string;
  /** Whether the reader has been there (RN11). Under clouds, nobody would see the details. */
  known: boolean;
  /** Scenery: the story never goes there. */
  backdrop?: boolean;
  /** Where it is, and its outline as the camera sees it (LabelSpot). The edges of the map have none: they're
   *  always around. */
  spot: { x: number; y: number; z: number; box: LabelSpot["box"] } | null;
}

/** What's on screen, once the camera gets where it's going. In CSS pixels. */
export interface View {
  target: CameraTarget;
  width: number;
  height: number;
}

/** Pixels that something 1 unit wide takes at distance 1 from the camera, per pixel of screen height. */
const FOCAL = 1 / (2 * Math.tan((FOV_DEG * Math.PI) / 360));

/** The outline of a place in pixels from the middle of the screen, or null if it's all behind the camera. */
function onScreen({ x, y, z, box: [west, east, top, bottom] }: NonNullable<ModelPlace["spot"]>, { target, height }: View) {
  const middle = toMapY(y, z - target.z);
  // Things further north are further away, and smaller. Measured where the place comes closest to the middle of
  // the screen: the center of a large one may well be behind the camera.
  const nearest = Math.min(middle + bottom, Math.max(middle + top, 0));
  const south = (nearest - toMapY(y, 0)) / DEPTH;
  const away = target.height * CAMERA_DISTANCE - (y + south * TILT) / CAMERA_DISTANCE;
  if (away <= 0) return null;

  const scale = (height * FOCAL) / away;
  return {
    west: (x - target.x + west) * scale,
    east: (x - target.x + east) * scale,
    top: (middle + top) * scale,
    bottom: (middle + bottom) * scale,
  };
}

type Outline = NonNullable<ReturnType<typeof onScreen>>;
const isInside = ({ west, east, top, bottom }: Outline, { width, height }: View, margin: number) => {
  const [side, end] = [width * (0.5 + margin), height * (0.5 + margin)];
  return west <= side && east >= -side && top <= end && bottom >= -end;
};

/** Whether a place comes first or after. `restored` is the view the reader left the map at, if that's how it
 *  opens: then what's off the screen can wait too. */
export function waveOf({ known, backdrop, spot }: ModelPlace, restored: View | null): 1 | 2 {
  if (!known || backdrop) return 2;
  if (!restored || !spot) return 1;

  const outline = onScreen(spot, restored);
  return outline && isInside(outline, restored, 0) ? 1 : 2;
}

/** Whether a place is worth its detailed version at a view. The edges of the map don't go by this. */
export function needsDetail({ known, spot }: ModelPlace, view: View): boolean {
  if (!known || !spot) return false;

  const outline = onScreen(spot, view);
  if (!outline || !isInside(outline, view, VIEW_MARGIN)) return false;
  return Math.max(outline.east - outline.west, outline.bottom - outline.top) >= detailPixels(view.height);
}

/** What a model may show by now. It only ever moves forward. */
export type ModelStage = "waiting" | "basic" | "detailed";

/** Lives outside React: each model listens to its own stage, so one of them moving on doesn't render the map. */
export function createModelLoading() {
  let items = new Map<string, { known: boolean; wave: 1 | 2; settled: boolean }>();
  const asked = new Set<string>();
  const listeners = new Set<() => void>();
  let planned = false;
  let wave1Settled = false;
  let allSettled = false;

  const update = () => {
    const pending = [...items.values()].filter(({ settled }) => !settled);
    // For good: an island revealed later, still downloading, takes away nothing that's already there.
    wave1Settled ||= planned && !pending.some(({ wave }) => wave === 1);
    allSettled = planned && pending.length === 0;
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    /** Everything on the map, every time that changes. A place the reader has just got to know goes first,
     *  wherever it is. */
    plan(places: ModelPlace[], restored: View | null) {
      items = new Map(
        places.map((place) => {
          const before = items.get(place.path);
          const revealed = before && !before.known && place.known && !place.backdrop;
          const wave = revealed ? 1 : (before?.wave ?? waveOf(place, restored));
          return [place.path, { known: place.known, wave, settled: before?.settled ?? false }];
        }),
      );
      planned = true;
      update();
    },

    /** The basic version is in, or never will be: either way, nobody should wait for it any longer. */
    settle(path: string) {
      const item = items.get(path);
      if (!item || item.settled) return;
      item.settled = true;
      update();
    },

    /** Wants the detailed version of these. There's no way back, so nothing blinks between the two. */
    ask(paths: string[]) {
      const fresh = paths.filter((path) => !asked.has(path));
      if (fresh.length === 0) return;
      fresh.forEach((path) => asked.add(path));
      update();
    },

    stageOf(path: string): ModelStage {
      if (asked.has(path)) return "detailed";
      return wave1Settled || items.get(path)?.wave === 1 ? "basic" : "waiting";
    },

    /** Whether everything the reader is waiting for is on the map. */
    isWave1Settled: () => wave1Settled,
    /** Whether the second wave is over as well. */
    isAllSettled: () => allSettled,
  };
}

/** One for the page, like the cache of the files themselves: what was downloaded stays so if the map is mounted again. */
export const modelLoading = createModelLoading();

export const useModelStage = (path: string) =>
  useSyncExternalStore(modelLoading.subscribe, () => modelLoading.stageOf(path));

export const useWave1Settled = () => useSyncExternalStore(modelLoading.subscribe, modelLoading.isWave1Settled);
