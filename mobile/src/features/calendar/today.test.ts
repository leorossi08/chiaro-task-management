import { expect, it } from "vitest";
import { task } from "@/test/fakeApi";
import { tasksForToday } from "./today";

const now = new Date(2027, 0, 13, 10);
const due = (day: number, hour: number, minute = 0) =>
  new Date(2027, 0, day, hour, minute).toISOString();
const ids = (list: { id: string }[]) => list.map(({ id }) => id);

it("gathers what is late and what is for today, by hour", () => {
  const { overdue, today } = tasksForToday(
    [
      task({ id: "evening", due_at: due(13, 20) }),
      task({ id: "earlier today", due_at: due(13, 8) }),
      task({ id: "yesterday", due_at: due(12, 23, 59) }),
      task({ id: "last week", due_at: due(5, 9), project_id: "p2" }),
      task({ id: "tomorrow", due_at: due(14, 0) }),
      task({ id: "done", due_at: due(13, 9), status: "done" }),
      task({ id: "trash", due_at: due(13, 9), deleted_at: due(13, 9) }),
      task({ id: "no date" }),
    ],
    now,
  );
  expect(ids(overdue)).toEqual(["last week", "yesterday"]);
  expect(ids(today)).toEqual(["earlier today", "evening"]);
});

it("puts years in the right order", () => {
  const old = task({ id: "old", due_at: new Date(2026, 11, 31, 9).toISOString() });
  expect(ids(tasksForToday([task({ id: "new", due_at: due(1, 9) }), old], now).overdue)).toEqual([
    "old",
    "new",
  ]);
});
