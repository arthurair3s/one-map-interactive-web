/**
 * Where a name lies on the map, and how big it is. Plain numbers in, plain numbers out, and no
 * imports: 3d/scripts/names.mjs, in the docs repo, loads this very file to choose the spots in
 * labelSpots.json, so what it checked is what the map draws.
 */

/** "aside": a place off the route, one the story only talks about. */
export type LabelKind = "land" | "place" | "aside";
/** Which side of the island the name lies on. "on": over the thing it names. */
export type LabelSide = "below" | "above" | "left" | "right" | "on";

/** Chosen once per name, for good: neither zoom, click, search nor arc moves a name around its island. */
export interface LabelSpot {
  side: LabelSide;
  /** How far it slides along that side, as a fraction of its own width (or height, on the sides). */
  shift: number;
  /** Height of the letters, in world units: names are painted on the sea, and grow with the map. */
  size: number;
  /** Zoom from which there's room for it, in pixels per world unit, by language. */
  from: Record<string, number>;
  /** The island as the camera sees it, around its own position: west, east, top and bottom, in map
   *  units (see `toMapY`). Measured on the model, with its height. */
  box: [number, number, number, number];
}

/** The camera looks down at a fixed angle (IsometricCamera's TILT): a distance along z shrinks to
 *  DEPTH of itself on screen, and something y units tall climbs the screen by HEIGHT of that. */
export const DEPTH = 0.8;
const HEIGHT = 0.6;
/** A point of the world on the plane of the screen, still in world units. */
export const toMapY = (y: number, z: number) => z * DEPTH - y * HEIGHT;

/** From this height on, an island is in the sky, and not a hill on some land. */
const SKY = 100;
/** How far up the plane is where an island has its name, its clouds and the camera's attention: the sea, or its own sky. */
export const skyHeight = (y: number) => (y >= SKY ? y : 0);

/** Letters never get smaller nor bigger than this on screen, in pixels: from afar they'd be
 *  unreadable, and up close they'd cover the island they name. */
export const LETTERS: Record<LabelKind, { min: number; max: number }> = {
  land: { min: 17, max: 46 },
  place: { min: 13, max: 34 },
  aside: { min: 12, max: 30 },
};

/** Between the island and its name, in map units. */
const GAP = 6;

/** The original name in parentheses — "Cidade das Conchas (Shells Town)" — goes on a second,
 *  smaller line, so a translated name isn't twice as wide as the others. */
export const SECOND_LINE = 0.72;
export const LINE_HEIGHT = 1.25;
export const STROKE_WIDTH = 0.16;

export function splitName(name: string): string[] {
  const match = name.match(/^(.+?)\s*(\([^()]+\))$/);
  return match ? [match[1], match[2]] : [name];
}

/** Size of a whole name for letters of height 1. `measure` gives the width of a text at that height. */
export function textShape(name: string, measure: (text: string) => number) {
  const lines = splitName(name).map((text, i) => ({ text, size: i === 0 ? 1 : SECOND_LINE }));

  return {
    lines,
    width: Math.max(...lines.map(({ text, size }) => measure(text) * size)) + STROKE_WIDTH * 2,
    height: lines.reduce((sum, { size }) => sum + size * LINE_HEIGHT, 0) + STROKE_WIDTH * 2,
  };
}

/** Height of the letters in world units, at a zoom of `pixelsPerUnit`. */
export function letterSize(size: number, kind: LabelKind, pixelsPerUnit: number) {
  const { min, max } = LETTERS[kind];
  return Math.max(min / pixelsPerUnit, Math.min(size, max / pixelsPerUnit));
}

/**
 * Center and size of a name, around the position of what it names. x and width in world units;
 * `mapY` on the plane of the screen, and `depth` along z, where the name lies flat. Whatever its size, the
 * edge next to the island stays put.
 */
export function placeLabel(
  { side, shift, size, box: [west, east, top, bottom] }: Pick<LabelSpot, "side" | "shift" | "size" | "box">,
  shape: { width: number; height: number },
  kind: LabelKind,
  pixelsPerUnit: number,
) {
  const letters = letterSize(size, kind, pixelsPerUnit);
  const width = shape.width * letters;
  const depth = shape.height * letters;
  const seen = depth * DEPTH;
  const middle = { x: (west + east) / 2, mapY: (top + bottom) / 2 };

  const center = {
    below: { x: middle.x + shift * width, mapY: bottom + GAP + seen / 2 },
    above: { x: middle.x + shift * width, mapY: top - GAP - seen / 2 },
    right: { x: east + GAP + width / 2, mapY: middle.mapY + shift * seen },
    left: { x: west - GAP - width / 2, mapY: middle.mapY + shift * seen },
    on: middle,
  }[side];

  return { ...center, width, depth, z: center.mapY / DEPTH };
}

/** For an island the pipeline hasn't measured (no model yet): under it, as a round one. */
export function roundIslandSpot(radius: number): LabelSpot {
  const size = 13;
  return { side: "below", shift: 0, size, from: {}, box: [-radius, radius, -radius * DEPTH, radius * DEPTH] };
}

/** Whether there's room for it. A name already showing holds on a little longer, so that stopping
 *  right at the limit doesn't make it blink. */
export function hasRoom({ from, size }: Pick<LabelSpot, "from" | "size">, locale: string, pixelsPerUnit: number, showing: boolean) {
  const needed = from[locale] ?? LETTERS.place.min / size / 1.5;
  return pixelsPerUnit >= needed * (showing ? 0.94 : 1);
}
