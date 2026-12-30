import type { TaskSort } from "@web/features/tasks/types";
import type { Task } from "@/data/types";

export interface Filters {
  search: string;
  /** Empty for all. */
  tag: string;
  overdue: boolean;
  sort: TaskSort;
}

export const NO_FILTERS: Filters = { search: "", tag: "", overdue: false, sort: "position" };

export const isOverdue = (task: Task, now: Date) =>
  task.due_at !== null && task.status !== "done" && Date.parse(task.due_at) < now.getTime();

/** On a phone keyboard accents are often skipped, so "cafe" also finds "café". */
const simple = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const byDue = (direction: 1 | -1) => (a: Task, b: Task) => {
  // Without a due date, always last.
  if (!a.due_at || !b.due_at) return a.due_at ? -1 : b.due_at ? 1 : 0;
  return direction * (Date.parse(a.due_at) - Date.parse(b.due_at));
};

const ORDER: Record<TaskSort, ((a: Task, b: Task) => number) | null> = {
  position: null,
  due_asc: byDue(1),
  due_desc: byDue(-1),
  created_desc: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  title_asc: (a, b) => a.title.localeCompare(b.title),
};

export function filterTasks(tasks: Task[], filters: Filters, now: Date): Task[] {
  const text = simple(filters.search.trim());
  const found = tasks.filter(
    (task) =>
      (!text || simple(`${task.title}\n${task.description}\n${task.tags.join(" ")}`).includes(text)) &&
      (!filters.tag || task.tags.includes(filters.tag)) &&
      (!filters.overdue || isOverdue(task, now)),
  );
  const order = ORDER[filters.sort];
  return order ? found.sort(order) : found;
}

/** How many choices, besides the text, are changing the list. */
export const activeCount = ({ tag, overdue, sort }: Filters) =>
  Number(tag !== "") + Number(overdue) + Number(sort !== "position");
