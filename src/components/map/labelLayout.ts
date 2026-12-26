/** Decides which names the map shows at a given zoom. Plain numbers in, ids out: no
 *  three.js, no React, so the rules can be tested on their own. */

export interface LabelBox {
  id: string;
  /** World position the text hangs from (top center). */
  x: number;
  y: number;
  z: number;
  /** Size on screen, in pixels — constant, names don't grow with the zoom. */
  width: number;
  height: number;
}

export interface LandLabel extends LabelBox {
  /** Width of the landmass, in world units. */
  landWidth: number;
  /** Names of the places standing on it. */
  places: LabelBox[];
}

interface LayoutInput {
  lands: LandLabel[];
  /** Islands that are their own land: always named, there's no bigger name to fall back to. */
  islands: LabelBox[];
  /** Names the reader asked for (marked island, search results): never traded for a land name. */
  pinned: ReadonlySet<string>;
  /** Screen pixels per world unit at the current zoom. */
  pixelsPerUnit: number;
}

/** How much a distance along z, or a height, shrinks on screen: the camera looks down at a
 *  fixed angle (IsometricCamera's TILT), so these are the sine and cosine of it — constants,
 *  not something to re-measure per frame. It also means panning never changes which names
 *  are visible. */
const DEPTH_SCALE = 0.8;
const HEIGHT_SCALE = 0.6;

/** Below this size on screen the land reads as one thing, and gets one name. */
const MIN_LAND_WIDTH_FOR_PLACES = 640;

/** Breathing room around every name, in pixels. */
const GAP_X = 10;
const GAP_Y = 3;

/** Vertical center on screen, in pixels, growing downwards. */
function screenY(label: LabelBox, pixelsPerUnit: number) {
  return (label.z * DEPTH_SCALE - label.y * HEIGHT_SCALE) * pixelsPerUnit + label.height / 2;
}

function overlaps(a: LabelBox, b: LabelBox, pixelsPerUnit: number) {
  const dx = Math.abs(a.x - b.x) * pixelsPerUnit;
  const dy = Math.abs(screenY(a, pixelsPerUnit) - screenY(b, pixelsPerUnit));

  return dx < (a.width + b.width) / 2 + GAP_X && dy < (a.height + b.height) / 2 + GAP_Y;
}

/**
 * Like a printed map: from afar a landmass carries a single name; up close that name gives
 * way to the places on it, all of them at once and only when they fit side by side. No two
 * visible names ever overlap — when they would, the less important one waits for more zoom.
 */
export function visibleLabels({ lands, islands, pinned, pixelsPerUnit }: LayoutInput): Set<string> {
  const byPriority: LabelBox[] = [];
  const all = [...islands, ...lands.flatMap((land) => land.places)];
  byPriority.push(...all.filter((label) => pinned.has(label.id)));

  const places: LabelBox[] = [];
  for (const land of lands) {
    const roomy = land.landWidth * pixelsPerUnit >= MIN_LAND_WIDTH_FOR_PLACES;
    const fit = land.places.every((a, i) => land.places.slice(i + 1).every((b) => !overlaps(a, b, pixelsPerUnit)));

    if (roomy && fit && land.places.length > 0) places.push(...land.places);
    else byPriority.push(land);
  }
  byPriority.push(...islands, ...places);

  const shown = new Map<string, LabelBox>();
  for (const label of byPriority) {
    if (shown.has(label.id)) continue;
    if ([...shown.values()].every((other) => !overlaps(label, other, pixelsPerUnit))) shown.set(label.id, label);
  }

  return new Set(shown.keys());
}
