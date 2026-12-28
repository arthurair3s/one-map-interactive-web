import * as THREE from "three";
import { drawAccents } from "./accents";
import { LETTERS, LINE_HEIGHT, STROKE_WIDTH, textShape, type LabelKind } from "./labelPlacement";

const FONT_FAMILY = "Kauffer Hand";
const FILL = "#f4ecd8";
const FILL_SELECTED = "#eaf3fc";
const STROKE = "#0b2a47";
/** How thick the pen of an accent is, next to the height of the letters: like the thin parts of them. */
const PEN = 0.085;

export const LABEL_FONT = `16px "${FONT_FAMILY}"`;

const fontAt = (size: number, fontReady: boolean) => `${size}px ${fontReady ? `"${FONT_FAMILY}"` : "serif"}`;

/** Draws a name as big as it ever gets on screen, at `dpr` texture pixels per screen pixel, and
 *  says how wide and tall it came out for letters of height 1. */
export function drawLabel(name: string, kind: LabelKind, selected: boolean, fontReady: boolean, dpr: number) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  const letters = LETTERS[kind].max * dpr;
  ctx.font = fontAt(letters, fontReady);
  const shape = textShape(name, (text) => ctx.measureText(text).width / letters);

  // Resizing clears the context, so every style below is set after it.
  canvas.width = Math.ceil(shape.width * letters);
  canvas.height = Math.ceil(shape.height * letters);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = STROKE;
  ctx.fillStyle = selected ? FILL_SELECTED : FILL;

  let top = STROKE_WIDTH * letters;
  for (const { text, size } of shape.lines) {
    const height = size * LINE_HEIGHT * letters;
    ctx.font = fontAt(size * letters, fontReady);
    ctx.lineWidth = size * STROKE_WIDTH * letters;
    const [x, y, letter] = [canvas.width / 2, top + height / 2, size * letters];
    ctx.strokeText(text, x, y);
    drawAccents(ctx, text, x, y, letter, (PEN + STROKE_WIDTH) * letter, STROKE);
    ctx.fillText(text, x, y);
    drawAccents(ctx, text, x, y, letter, PEN * letter, FILL);
    top += height;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // From afar a name is a fraction of the size it was drawn at, and it lies at an angle: without
  // mipmaps and anisotropy the strokes of the letters break up.
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 8;

  return { texture, shape };
}
