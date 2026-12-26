import * as THREE from "three";

export type LabelKind = "land" | "place";

const FONT_FAMILY = "Kauffer Hand";
const FILL = "#f4ecd8";
const FILL_SELECTED = "#eaf3fc";
const STROKE = "#0b2a47";

/** Font size on screen, in pixels. Two sizes on purpose: the land's name is a title, a
 *  place's name is a caption. */
const FONT_SIZE: Record<LabelKind, number> = { land: 30, place: 19 };
/** The original name in parentheses — "Cidade das Conchas (Shells Town)" — goes on a
 *  second, smaller line, so a translated name isn't twice as wide as the others. */
const SECOND_LINE = 0.72;
const LINE_HEIGHT = 1.25;
const STROKE_WIDTH = 0.16;

export const LABEL_FONT = `${FONT_SIZE.land}px "${FONT_FAMILY}"`;

export function splitName(name: string): string[] {
  const match = name.match(/^(.+?)\s*(\([^()]+\))$/);
  return match ? [match[1], match[2]] : [name];
}

function layout(ctx: CanvasRenderingContext2D, name: string, kind: LabelKind, fontReady: boolean) {
  const family = fontReady ? `"${FONT_FAMILY}"` : "serif";
  const lines = splitName(name).map((text, i) => {
    const size = FONT_SIZE[kind] * (i === 0 ? 1 : SECOND_LINE);
    const font = `${size}px ${family}`;
    ctx.font = font;
    return { text, size, font, width: ctx.measureText(text).width };
  });
  const pad = FONT_SIZE[kind] * STROKE_WIDTH;

  return {
    lines,
    width: Math.max(...lines.map((line) => line.width)) + pad * 2,
    height: lines.reduce((sum, line) => sum + line.size * LINE_HEIGHT, 0) + pad * 2,
    pad,
  };
}

let measuring: CanvasRenderingContext2D | null = null;

/** Size on screen, in pixels, without drawing anything. */
export function measureLabel(name: string, kind: LabelKind, fontReady: boolean) {
  measuring ??= document.createElement("canvas").getContext("2d")!;
  const { width, height } = layout(measuring, name, kind, fontReady);
  return { width, height };
}

/** Draws the name at `resolution` texture pixels per screen pixel. */
export function drawLabel(name: string, kind: LabelKind, selected: boolean, fontReady: boolean, resolution: number) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const { lines, width, height, pad } = layout(ctx, name, kind, fontReady);

  // Resizing clears the context, so every style below is set after it.
  canvas.width = Math.ceil(width * resolution);
  canvas.height = Math.ceil(height * resolution);
  ctx.scale(resolution, resolution);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = STROKE;
  ctx.fillStyle = selected ? FILL_SELECTED : FILL;

  let top = pad;
  for (const line of lines) {
    const y = top + (line.size * LINE_HEIGHT) / 2;
    ctx.font = line.font;
    ctx.lineWidth = line.size * STROKE_WIDTH;
    ctx.strokeText(line.text, width / 2, y);
    ctx.fillText(line.text, width / 2, y);
    top += line.size * LINE_HEIGHT;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // The canvas is sized to the text, never a power of 2, and it's shown at a constant size
  // on screen, close to the one it was drawn at: mipmaps would only blur or stretch it.
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  return { texture, width, height };
}
