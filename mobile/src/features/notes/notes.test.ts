import { beforeEach, expect, it } from "vitest";
import { notes, written } from "./notes";
import type { Stroke } from "./strokes";

const line: Stroke = { id: "s", ink: 0, width: 3, points: [[0, 0, 0.5]] };

beforeEach(() => notes.forget());

it("keeps the notes of each task, in the order they were made", () => {
  notes.save("task", { id: "1", strokes: [line] });
  notes.save("task", { id: "2", strokes: [line] });
  notes.save("other", { id: "3", strokes: [line] });
  notes.save("task", { id: "1", strokes: [line, line] });
  expect(notes.of("task").map(({ id, strokes }) => [id, strokes.length])).toEqual([["1", 2], ["2", 1]]);
});

it("does not show a blank sheet", () => {
  notes.save("task", { id: "1", strokes: [] });
  notes.save("task", { id: "2", strokes: [line] });
  expect(written(notes.of("task")).map(({ id }) => id)).toEqual(["2"]);
});

it("forgets everything on sign-out", () => {
  notes.save("task", { id: "1", strokes: [line] });
  notes.forget();
  expect(notes.of("task")).toEqual([]);
});
