import { describe, expect, it } from "vitest";
import { nextDue, nextDueOf, readRepeat, writeRepeat } from "../repeat";

const at = (...date: [number, number, number, number?, number?]) =>
  new Date(date[0], date[1] - 1, date[2], date[3] ?? 9, date[4] ?? 0);
const iso = (...date: Parameters<typeof at>) => at(...date).toISOString();

describe("nextDue", () => {
  it.each<[string, string, string, Date, Date]>([
    ["on time", "daily", iso(2027, 1, 4), at(2027, 1, 4, 9, 5), at(2027, 1, 5)],
    ["early", "daily", iso(2027, 1, 4), at(2027, 1, 2), at(2027, 1, 5)],
    ["days later", "daily", iso(2027, 1, 4), at(2027, 1, 20, 8), at(2027, 1, 20)],
    ["days later, past the hour", "daily", iso(2027, 1, 4), at(2027, 1, 20, 10), at(2027, 1, 21)],
    ["next weekday", "weekly:1,3", iso(2027, 1, 4), at(2027, 1, 4, 10), at(2027, 1, 6)],
    ["next week", "weekly:1,3", iso(2027, 1, 6), at(2027, 1, 6, 10), at(2027, 1, 11)],
    ["same day of the month", "monthly:15", iso(2027, 1, 15), at(2027, 1, 15), at(2027, 2, 15)],
    ["short month", "monthly:31", iso(2027, 1, 31), at(2027, 1, 31), at(2027, 2, 28)],
    ["back to the 31st", "monthly:31", iso(2027, 2, 28), at(2027, 2, 28), at(2027, 3, 31)],
    ["leap year", "monthly:30", iso(2028, 1, 30), at(2028, 1, 30), at(2028, 2, 29)],
    ["over the new year", "monthly:5", iso(2026, 12, 5), at(2026, 12, 6), at(2027, 1, 5)],
  ])("%s", (_name, rule, due, now, expected) => {
    expect(nextDue(rule, due, now)).toEqual(expected);
  });

  it("keeps a due date without an hour at the end of the day", () => {
    const due = iso(2027, 1, 4, 23, 59);
    expect(nextDue("daily", due, at(2027, 1, 6))).toEqual(at(2027, 1, 6, 23, 59));
  });

  it("does not guess an unknown rule", () => {
    expect(nextDue("yearly", iso(2027, 1, 4), at(2027, 1, 4))).toBeNull();
  });
});

it("tells the next date only when a repeating task gets done", () => {
  const task = { status: "todo", repeat: "daily", due_at: iso(2027, 1, 4) };
  const now = at(2027, 1, 4);
  expect(nextDueOf(task, "done", now)).toEqual({ next_due_at: iso(2027, 1, 5) });
  expect(nextDueOf(task, "doing", now)).toEqual({});
  expect(nextDueOf({ ...task, status: "done" }, "done", now)).toEqual({});
  expect(nextDueOf({ ...task, repeat: null }, "done", now)).toEqual({});
});

describe("the rule and the form", () => {
  it("goes there and back", () => {
    const due = iso(2027, 1, 6);
    for (const rule of ["daily", "weekly:1,3", "monthly:6"]) {
      expect(writeRepeat(readRepeat(rule), due, rule)).toBe(rule);
    }
    expect(readRepeat(null).kind).toBeNull();
    expect(writeRepeat(readRepeat("daily"), null)).toBeNull();
  });

  it("starts from the due date", () => {
    expect(writeRepeat({ kind: "weekly", weekdays: [] }, iso(2027, 1, 6))).toBe("weekly:3");
    expect(writeRepeat({ kind: "monthly", weekdays: [] }, iso(2027, 1, 6))).toBe("monthly:6");
  });

  it("remembers the 31st in a short month, until the day changes", () => {
    const monthly = readRepeat("monthly:31");
    expect(writeRepeat(monthly, iso(2027, 2, 28), "monthly:31")).toBe("monthly:31");
    expect(writeRepeat(monthly, iso(2027, 2, 10), "monthly:31")).toBe("monthly:10");
  });
});
