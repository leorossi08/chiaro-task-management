import { expect, it } from "vitest";
import { task } from "@/test/fakeApi";
import { dateOf, dayKey, monthWeeks, onDay, tasksByDay, weekOf } from "./month";

it("covers the month with whole weeks", () => {
  const weeks = monthWeeks(2027, 1, "pt-BR"); // February 2027 starts on a Monday.
  expect(weeks).toHaveLength(5);
  expect(dayKey(weeks[0]![0]!)).toBe("2027-01-31");
  expect(dayKey(weeks[4]![6]!)).toBe("2027-03-06");
  const italian = monthWeeks(2027, 1, "it-IT");
  expect(italian).toHaveLength(4);
  expect(dayKey(italian[0]![0]!)).toBe("2027-02-01");
});

it("gives the week of a day, from the first day of the week of the language", () => {
  const sunday = new Date(2027, 0, 3);
  expect(weekOf(sunday, "pt-BR").map(dayKey)[0]).toBe("2027-01-03");
  const italian = weekOf(sunday, "it-IT").map(dayKey);
  expect([italian[0], italian[6]]).toEqual(["2026-12-28", "2027-01-03"]);
});

it("groups by the day on this phone, open tasks first", () => {
  const due_at = new Date(2027, 1, 3, 23, 59).toISOString();
  const early = new Date(2027, 1, 3, 0, 10).toISOString();
  const days = tasksByDay([
    task({ id: "done", due_at: early, status: "done" }),
    task({ id: "late", due_at }),
    task({ id: "early", due_at: early }),
    task({ id: "trash", due_at, deleted_at: due_at }),
    task({ id: "none" }),
  ]);
  expect([...days].map(([day, list]) => [day, list.map(({ id }) => id)])).toEqual([
    ["2027-02-03", ["early", "late", "done"]],
  ]);
});

it("changes the day and keeps the hour, also when the clocks change", () => {
  const due = new Date(2027, 0, 31, 9, 30).toISOString();
  // Clocks change in March in the United States and Italy.
  for (const key of ["2027-02-28", "2027-03-29", "2028-02-29", "2026-12-31"]) {
    const moved = new Date(onDay(due, dateOf(key)));
    expect(dayKey(moved)).toBe(key);
    expect([moved.getHours(), moved.getMinutes()]).toEqual([9, 30]);
  }
});
