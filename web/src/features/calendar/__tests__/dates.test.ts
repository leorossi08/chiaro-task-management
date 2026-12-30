import { describe, expect, it } from "vitest";
import type { Task } from "../../tasks/types";
import { dayKey, monthWeeks, moveToDay, tasksByDay, tasksForToday, weekOf } from "../dates";

const at = (day: string, hour = "10:00") => new Date(`${day}T${hour}`).toISOString();
const task = (id: string, due_at: string | null, status: Task["status"] = "todo") =>
  ({ id, due_at, status }) as Task;
const ids = (tasks: Task[] = []) => tasks.map(({ id }) => id);

describe("calendar dates", () => {
  it("covers the month with whole weeks, from the first day of the week of the language", () => {
    const brazil = monthWeeks(2026, 11, "pt-BR");
    expect(brazil).toHaveLength(5);
    expect(dayKey(brazil[0]![0]!)).toBe("2026-11-29");
    expect(dayKey(monthWeeks(2026, 11, "it-IT")[0]![0]!)).toBe("2026-11-30");
  });

  it("gives the week of a day, from the first day of the week of the language", () => {
    const sunday = new Date(2027, 0, 3);
    expect(weekOf(sunday, "pt-BR").map(dayKey)[0]).toBe("2027-01-03");
    const italian = weekOf(sunday, "it-IT").map(dayKey);
    expect([italian[0], italian[6]]).toEqual(["2026-12-28", "2027-01-03"]);
  });

  it("lists the tasks of a day by hour, with the finished ones last", () => {
    const days = tasksByDay([
      task("done", at("2026-12-30", "08:00"), "done"),
      task("late", at("2026-12-30", "23:59")),
      task("early", at("2026-12-30", "09:00")),
      task("none", null),
    ]);
    expect(ids(days.get("2026-12-30"))).toEqual(["early", "late", "done"]);
    expect(days.size).toBe(1);
  });

  it("separates what is late from what is for today", () => {
    const { overdue, today } = tasksForToday(
      [
        task("yesterday", at("2026-12-29")),
        task("older", at("2026-12-01")),
        task("this morning", at("2026-12-30", "08:00")),
        task("finished", at("2026-12-30"), "done"),
        task("tomorrow", at("2026-12-31")),
      ],
      new Date("2026-12-30T12:00"),
    );
    expect(ids(overdue)).toEqual(["older", "yesterday"]);
    expect(ids(today)).toEqual(["this morning"]);
  });

  it("changes the day and keeps the hour", () => {
    expect(moveToDay(at("2026-01-31", "18:30"), "2026-02-05")).toBe(at("2026-02-05", "18:30"));
  });
});
