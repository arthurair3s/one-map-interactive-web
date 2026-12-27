/** Decides which names the map shows at a given zoom, and on which side of its island each
 *  one goes. Plain numbers in, plain numbers out: no three.js, no React, so the rules can be
 *  tested on their own. */

export interface LabelBox {
  id: string;
  /** World position the text hangs from (top center): just off the southern edge. */
  x: number;
  y: number;
  z: number;
  /** Where it stands instead when the name goes above: just off the northern edge. Without
   *  it, the name only ever slides sideways. */
  zAbove?: number;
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

/** The ground an island or a land takes up on the map. Its id is the one of its name, which is
 *  the only name allowed on it. */
export interface Footprint {
  id: string;
  /** Center, in world units. */
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
}

export interface Placement {
  /** How far the text slides sideways from its anchor, as a fraction of its own width. */
  shift: number;
  above: boolean;
}

interface LayoutInput {
  lands: LandLabel[];
  /** Islands that are their own land: always named, there's no bigger name to fall back to. */
  islands: LabelBox[];
  /** What a name shouldn't cover: every land, and every island that is its own land. */
  footprints: Footprint[];
  /** Names the reader asked for (marked island, search results): never traded for a land name. */
  pinned: ReadonlySet<string>;
  /** Screen pixels per world unit at the current zoom. */
  pixelsPerUnit: number;
}

/** Like on a printed map: under the island whenever that's free, then the next best spot. */
export const BELOW: Placement = { shift: 0, above: false };
const SHIFTS = [0, 0.25, -0.25, 0.5, -0.5];
const PLACEMENTS: Placement[] = [false, true].flatMap((above) => SHIFTS.map((shift) => ({ shift, above })));

/** How much a distance along z, or a height, shrinks on screen: the camera looks down at a
 *  fixed angle (IsometricCamera's TILT), so these are the sine and cosine of it — constants,
 *  not something to re-measure per frame. It also means panning never changes which names
 *  are visible, nor where they are. */
const DEPTH_SCALE = 0.8;
const HEIGHT_SCALE = 0.6;

/** Below this size on screen the land reads as one thing, and gets one name. */
const MIN_LAND_WIDTH_FOR_PLACES = 640;

/** Breathing room around every name, in pixels: from other names, and from islands. */
const NAME_GAP = { x: 10, y: 3 };
const GROUND_GAP = { x: 10, y: 1 };

/** Things further up the screen are further from the camera, so they sit closer together than
 *  `pixelsPerUnit` says; further down, the opposite. A spot only counts as free if it's free
 *  all over the screen. */
const PERSPECTIVE = [1, 0.75, 1.15];

/** Pixels on the map plane: center and size, y growing downwards. */
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function labelRect(label: LabelBox, { shift, above }: Placement, pixelsPerUnit: number): Rect {
  const z = above ? (label.zAbove ?? label.z) : label.z;
  const edge = (z * DEPTH_SCALE - label.y * HEIGHT_SCALE) * pixelsPerUnit;

  return {
    x: label.x * pixelsPerUnit + shift * label.width,
    y: edge + (above ? -label.height / 2 : label.height / 2),
    width: label.width,
    height: label.height,
  };
}

function groundRect({ x, y, z, width, depth }: Footprint, pixelsPerUnit: number): Rect {
  return {
    x: x * pixelsPerUnit,
    y: (z * DEPTH_SCALE - y * HEIGHT_SCALE) * pixelsPerUnit,
    width: width * pixelsPerUnit,
    height: depth * DEPTH_SCALE * pixelsPerUnit,
  };
}

/** Shared area, in pixels, once `a` has its breathing room. 0 when they're apart. */
function overlap(a: Rect, b: Rect, gap: { x: number; y: number }) {
  const x = (a.width + b.width) / 2 + gap.x - Math.abs(a.x - b.x);
  const y = (a.height + b.height) / 2 + gap.y - Math.abs(a.y - b.y);

  return x > 0 && y > 0 ? x * y : 0;
}

/** Whether two names stay clear of each other wherever they are on screen. */
function apart(a: LabelBox, atA: Placement, b: LabelBox, atB: Placement, pixelsPerUnit: number) {
  return PERSPECTIVE.every(
    (scale) =>
      overlap(labelRect(a, atA, pixelsPerUnit * scale), labelRect(b, atB, pixelsPerUnit * scale), NAME_GAP) === 0,
  );
}

/**
 * Like a printed map: from afar a landmass carries a single name; up close that name gives
 * way to the places on it, all of them at once and only when they fit side by side. No two
 * visible names ever overlap — when they would, the less important one waits for more zoom.
 * And no name covers somebody else's island while there's a free side of its own to go to.
 */
export function layoutLabels({ lands, islands, footprints, pinned, pixelsPerUnit }: LayoutInput): Map<string, Placement> {
  const ownLand = new Map(lands.flatMap((land) => land.places.map((place) => [place.id, land])));
  const isLand = new Set(lands.map((land) => land.id));

  const byPriority: LabelBox[] = [];
  const all = [...islands, ...lands.flatMap((land) => land.places)];
  byPriority.push(...all.filter((label) => pinned.has(label.id)));

  const places: LabelBox[] = [];
  for (const land of lands) {
    const roomy = land.landWidth * pixelsPerUnit >= MIN_LAND_WIDTH_FOR_PLACES;
    const fit = land.places.every((a, i) =>
      land.places.slice(i + 1).every((b) => apart(a, BELOW, b, BELOW, pixelsPerUnit)),
    );

    if (roomy && fit && land.places.length > 0) places.push(...land.places);
    else byPriority.push(land);
  }
  byPriority.push(...islands, ...places);

  const shown = new Map<string, { label: LabelBox; placement: Placement }>();


  function covered(label: LabelBox, placement: Placement) {
    let area = 0;
    for (const scale of PERSPECTIVE) {
      const rect = labelRect(label, placement, pixelsPerUnit * scale);
      for (const ground of footprints) {
        if (ground.id === label.id || ground.id === ownLand.get(label.id)?.id) continue;
        area += overlap(rect, groundRect(ground, pixelsPerUnit * scale), GROUND_GAP);
      }
    }
    return area;
  }

  for (const label of byPriority) {
    if (shown.has(label.id)) continue;

    // Places of the same land show all together: sliding one can't take its neighbor's spot.
    const waiting = (ownLand.get(label.id)?.places ?? []).filter(({ id }) => id !== label.id && !shown.has(id));

    const options = PLACEMENTS.filter(({ above }) => !above || label.zAbove !== undefined)
      .filter((placement) =>
        [...shown.values()].every((other) => apart(label, placement, other.label, other.placement, pixelsPerUnit)),
      )
      .filter(
        (placement) => placement.shift === 0 || waiting.every((other) => apart(label, placement, other, BELOW, pixelsPerUnit)),
      )
      .map((placement) => ({ placement, area: covered(label, placement) }));

    // A name with nowhere free to go waits for more zoom. The exceptions are the ones the map
    // can't do without: they settle for the spot that hides the least.
    const free = options.find(({ area }) => area === 0);
    const needed = isLand.has(label.id) || pinned.has(label.id) || label.zAbove === undefined;
    const best = free ?? (needed ? options.sort((a, b) => a.area - b.area)[0] : undefined);
    if (best) shown.set(label.id, { label, placement: best.placement });
  }

  return new Map([...shown].map(([id, { placement }]) => [id, placement]));
}
