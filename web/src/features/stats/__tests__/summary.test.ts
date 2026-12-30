import { describe, expect, it } from "vitest";
import type { DayActivity } from "../summary";
import {
  axisTicks,
  FOCUS_STEPS,
  formatBucket,
  formatDuration,
  sumDays,
  TASK_STEPS,
  toBuckets,
} from "../summary";

const day = (date: string, focus: number, tasks: number): DayActivity => ({
  date,
  focus_seconds: focus * 1500,
  focus_count: focus,
  tasks_completed: tasks,
});

describe("performance summary", () => {
  it("sums days and counts the ones with any activity", () => {
    const days = [day("2026-12-26", 2, 0), day("2026-12-27", 0, 0), day("2026-12-28", 0, 3)];
    expect(sumDays(days)).toEqual({
      focusSeconds: 3000,
      focusCount: 2,
      tasksCompleted: 3,
      activeDays: 2,
    });
  });

  it("groups days into weekly bars without losing any", () => {
    const days = Array.from({ length: 14 }, (_, i) =>
      day(`2026-12-${String(i + 1).padStart(2, "0")}`, 1, 1),
    );
    const weeks = toBuckets(days, 7);
    expect(weeks.map((week) => [week.from, week.to, week.tasksCompleted])).toEqual([
      ["2026-12-01", "2026-12-07", 7],
      ["2026-12-08", "2026-12-14", 7],
    ]);
    expect(weeks.map((week) => formatBucket(week, "pt-BR"))[0]).toBe("1 de dez – 7 de dez");
  });

  it("uses round axis steps that cover the highest value", () => {
    expect(axisTicks(0, TASK_STEPS)).toEqual([0, 1]);
    expect(axisTicks(7, TASK_STEPS)).toEqual([0, 2, 4, 6, 8]);
    expect(axisTicks(5 * 1500, FOCUS_STEPS).map(formatDuration)).toEqual([
      "0min", "1h", "2h", "3h",
    ]);
  });

  it("formats durations", () => {
    expect([0, 1500, 3600, 5100].map(formatDuration)).toEqual(["0min", "25min", "1h", "1h 25min"]);
  });
});
