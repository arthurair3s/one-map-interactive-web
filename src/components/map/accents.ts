/**
 * Kauffer Hand has accented letters, but draws them bare: "Gêmeos" came out as "Gemeos". The marks are
 * added here, by hand, in the same ink as the letters.
 */

/** A mark, as strokes around the middle of its letter. 1 is the height of the letters; y goes down. */
interface Mark {
  strokes: [number, number][][];
  /** Hangs from the letter instead of sitting on top of it. */
  below?: boolean;
}

const MARKS: Record<string, Mark> = {
  "\u0300": { strokes: [[[-0.09, -0.15], [0.05, -0.02]]] },
  "\u0301": { strokes: [[[0.09, -0.15], [-0.05, -0.02]]] },
  "\u0302": { strokes: [[[-0.13, -0.01], [0, -0.13], [0.13, -0.01]]] },
  "\u0303": { strokes: [[[-0.15, -0.03], [-0.08, -0.1], [0.01, -0.06], [0.08, -0.03], [0.15, -0.1]]] },
  "\u0308": { strokes: [[[-0.09, -0.05], [-0.085, -0.05]], [[0.085, -0.05], [0.09, -0.05]]] },
  "\u0327": { strokes: [[[0, -0.02], [0.05, 0.05], [0.01, 0.12], [-0.07, 0.12]]], below: true },
};

/** Its own dot already stands for the mark: with both, the letter reads as neither. */
const DOTTED = /^[ij]$/;

export interface Accent {
  /** Where its letter is in the text. */
  index: number;
  letter: string;
  mark: string;
}

/** The marks a text needs, letter by letter. */
export function accentsIn(text: string): Accent[] {
  return [...text].flatMap((character, index) => {
    const [letter, ...marks] = character.normalize("NFD");

    return DOTTED.test(letter) ? [] : marks.filter((mark) => mark in MARKS).map((mark) => ({ index, letter, mark }));
  });
}

/**
 * Traces the marks of a text drawn centered at `x`, with its middle at `y` and letters `size` tall.
 * Uses the font already set on the context; `width` and `ink` are those of the strokes.
 */
export function drawAccents(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, width: number, ink: string) {
  const characters = [...text];
  const start = x - ctx.measureText(text).width / 2;

  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.textAlign = "center";
  for (const { index, letter, mark } of accentsIn(text)) {
    const before = ctx.measureText(characters.slice(0, index).join("")).width;
    const box = ctx.measureText(letter);
    const { strokes, below } = MARKS[mark];
    const middle = start + before + box.width / 2;
    const edge = below ? y + box.actualBoundingBoxDescent : y - box.actualBoundingBoxAscent - size * 0.07;

    for (const [from, ...rest] of strokes) {
      ctx.beginPath();
      ctx.moveTo(middle + from[0] * size, edge + from[1] * size);
      for (const [dx, dy] of rest) ctx.lineTo(middle + dx * size, edge + dy * size);
      ctx.stroke();
    }
  }
  ctx.restore();
}
