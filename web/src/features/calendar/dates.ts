import type { Task } from "../tasks/types";

const pad = (value: number) => String(value).padStart(2, "0");

/** The calendar day where the person is, as in 2026-12-28. */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Italy starts the week on Monday; Brazil and the United States on Sunday. */
const firstWeekday = (language: string) => (language === "it-IT" ? 1 : 0);

/** Whole weeks that cover the month, with the days of its neighbours at the ends. */
export function monthWeeks(year: number, month: number, language: string): Date[][] {
  const before = (new Date(year, month, 1).getDay() - firstWeekday(language) + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => new Date(year, month, 1 - before + week * 7 + day)),
  );
}

/** The seven days of the week that has this date. */
export function weekOf(date: Date, language: string): Date[] {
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
    task.due_at ? { task, at: new Date(task.due_at) } : [],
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

/** The open tasks that ask for attention today. What is late comes with the oldest first. */
export function tasksForToday(tasks: Task[], now: Date): { overdue: Task[]; today: Task[] } {
  const days = tasksByDay(tasks.filter(({ status }) => status !== "done"));
  const today = dayKey(now);
  const past = [...days].filter(([day]) => day < today).sort(([a], [b]) => (a < b ? -1 : 1));
  return { overdue: past.flatMap(([, list]) => list), today: days.get(today) ?? [] };
}

/** The same hour on another day, given as in 2026-12-28. */
export function moveToDay(dueAt: string, day: string): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const due = new Date(dueAt);
  due.setFullYear(year, month - 1, date);
  return due.toISOString();
}
