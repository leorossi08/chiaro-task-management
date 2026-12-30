/** The sheet is always this wide, so a note looks the same on any screen. */
export const SHEET_WIDTH = 390;
/** For the thickness of the last line. */
const BOTTOM_MARGIN = 6;

/** Position on the sheet and pressure, from 0 to 1. */
export type StrokePoint = [x: number, y: number, pressure: number];

export interface Stroke {
  id: string;
  /** Place in the list of inks, so that the color follows the theme. */
  ink: number;
  width: number;
  points: StrokePoint[];
}

export interface History {
  strokes: Stroke[];
  past: Stroke[][];
  next: Stroke[][];
}

export const startHistory = (strokes: Stroke[]): History => ({ strokes, past: [], next: [] });

const change = (history: History, strokes: Stroke[]): History => ({
  strokes,
  past: [...history.past, history.strokes],
  next: [],
});

export const addStroke = (history: History, stroke: Stroke) =>
  change(history, [...history.strokes, stroke]);

/** Everything one pass of the eraser touched comes back with one undo. */
export function eraseStrokes(history: History, ids: string[]): History {
  const left = history.strokes.filter((stroke) => !ids.includes(stroke.id));
  return left.length === history.strokes.length ? history : change(history, left);
}

export const clearStrokes = (history: History) =>
  history.strokes.length > 0 ? change(history, []) : history;

export function undo({ strokes, past, next }: History): History {
  const last = past.at(-1);
  return last ? { strokes: last, past: past.slice(0, -1), next: [...next, strokes] } : { strokes, past, next };
}

export function redo({ strokes, past, next }: History): History {
  const last = next.at(-1);
  return last ? { strokes: last, past: [...past, strokes], next: next.slice(0, -1) } : { strokes, past, next };
}

/**
 * How wide the sheet may be drawn so that nothing written stays below the screen: a note made on
 * a tall phone also has to fit in a browser. The sheet has no scroll.
 */
export function fitWidth(strokes: Stroke[], width: number, height: number): number {
  let bottom = 0;
  for (const { points } of strokes) for (const [, y] of points) bottom = Math.max(bottom, y);
  if (bottom === 0) return width;
  return Math.min(width, Math.floor((height * SHEET_WIDTH) / (bottom + BOTTOM_MARGIN)));
}

/** A stroke as an SVG path, for the thumbnails. */
export function strokePath({ points }: Stroke): string {
  const [first, ...rest] = points;
  if (!first) return "";
  // A dot needs a line, even of no length, for its round cap to show.
  const line = rest.length > 0 ? rest : [first];
  return `M${first[0]} ${first[1]}${line.map(([x, y]) => `L${x} ${y}`).join("")}`;
}
