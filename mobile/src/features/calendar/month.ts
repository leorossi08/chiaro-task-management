import type { Task } from "@/data/types";
import type { AppLanguage } from "@/i18n/format";

const pad = (value: number) => String(value).padStart(2, "0");

/** The calendar day on this phone, as in 2026-12-28. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The opposite of `dayKey`. */
export function dateOf(key: string): Date {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** The same hour on another day of this phone's calendar. */
export function onDay(iso: string, day: Date): string {
  const at = new Date(iso);
  at.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
  return at.toISOString();
}

/** Italy starts the week on Monday; Brazil and the United States on Sunday. */
const firstWeekday = (language: AppLanguage) => (language === "it-IT" ? 1 : 0);

/** Whole weeks that cover the month, with the days of its neighbours at the ends. */
export function monthWeeks(year: number, month: number, language: AppLanguage): Date[][] {
  const before = (new Date(year, month, 1).getDay() - firstWeekday(language) + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => new Date(year, month, 1 - before + week * 7 + day)),
  );
}

/** The seven days of the week that has this date. */
export function weekOf(date: Date, language: AppLanguage): Date[] {
  const before = (date.getDay() - firstWeekday(language) + 7) % 7;
  return Array.from(
    { length: 7 },
    (_, day) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - before + day),
  );
}

/** Tasks with a due date, open ones first, then by hour. */
export function tasksByDay(tasks: Task[]): Map<string, Task[]> {
  const days = new Map<string, Task[]>();
  const due = tasks.flatMap((task) =>
    task.due_at && !task.deleted_at ? { task, at: new Date(task.due_at) } : [],
  );
  due.sort(
    (a, b) =>
      Number(a.task.status === "done") - Number(b.task.status === "done") ||
      a.at.getTime() - b.at.getTime(),
  );
  for (const { task, at } of due) {
    const key = dayKey(at);
    const list = days.get(key);
    if (list) list.push(task);
    else days.set(key, [task]);
  }
  return days;
}
