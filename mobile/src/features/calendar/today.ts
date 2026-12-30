import type { Task } from "@/data/types";
import { dayKey, tasksByDay } from "./month";

export interface Today {
  /** Due before today, the oldest first. */
  overdue: Task[];
  today: Task[];
}

/** The open tasks that ask for attention today, in every project. */
export function tasksForToday(tasks: Task[], now: Date): Today {
  const days = tasksByDay(tasks.filter(({ status }) => status !== "done"));
  const today = dayKey(now);
  const past = [...days].filter(([day]) => day < today).sort(([a], [b]) => (a < b ? -1 : 1));
  return { overdue: past.flatMap(([, list]) => list), today: days.get(today) ?? [] };
}
