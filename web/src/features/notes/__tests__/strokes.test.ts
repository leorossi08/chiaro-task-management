import { expect, it } from "vitest";
import {
  addStroke,
  clearStrokes,
  eraseStrokes,
  fitWidth,
  redo,
  startHistory,
  strokePath,
  undo,
  type Stroke,
} from "../strokes";

const stroke = (id: string): Stroke => ({ id, ink: 0, width: 3, points: [[1, 2, 0.5]] });
const ids = (history: { strokes: Stroke[] }) => history.strokes.map(({ id }) => id).join("");
const three = ["a", "b", "c"].map(stroke).reduce(addStroke, startHistory([]));

it("undoes and redoes strokes in order", () => {
  expect(ids(undo(three))).toBe("ab");
  expect(ids(undo(undo(three)))).toBe("a");
  expect(ids(redo(undo(undo(three))))).toBe("ab");
});

it("has nothing to undo in a note just opened", () => {
  const opened = startHistory([stroke("a")]);
  expect(undo(opened)).toEqual(opened);
  expect(redo(opened)).toEqual(opened);
});

it("brings back everything one pass of the eraser took", () => {
  const erased = eraseStrokes(three, ["a", "c"]);
  expect(ids(erased)).toBe("b");
  expect(ids(undo(erased))).toBe("abc");
});

it("does not count an eraser that touched nothing, or clearing an empty sheet", () => {
  expect(eraseStrokes(three, ["x"])).toBe(three);
  const empty = startHistory([]);
  expect(clearStrokes(empty)).toBe(empty);
  expect(ids(undo(clearStrokes(three)))).toBe("abc");
});

it("forgets what was undone once something new is written", () => {
  const written = addStroke(undo(three), stroke("d"));
  expect(ids(written)).toBe("abd");
  expect(redo(written)).toEqual(written);
});

it("draws a dot in the thumbnail", () => {
  expect(strokePath(stroke("a"))).toBe("M1 2L1 2");
});

it("shrinks the sheet only when something would stay below the screen", () => {
  const at = (y: number): Stroke => ({ id: "s", ink: 0, width: 2, points: [[10, y, 0.5]] });
  expect(fitWidth([], 390, 100)).toBe(390);
  expect(fitWidth([at(500)], 390, 600)).toBe(390);
  const width = fitWidth([at(700)], 390, 600);
  expect(width).toBeLessThan(390);
  expect((700 * width) / 390).toBeLessThan(600);
});
