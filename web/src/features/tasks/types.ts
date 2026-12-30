import type { ReminderChoice } from "../../shared/lib/reminder";

export type TaskStatus = "todo" | "doing" | "done";

export type TaskSort = "position" | "due_asc" | "due_desc" | "created_desc" | "title_asc";

export type ViewMode = "board" | "today" | "calendar" | "trash" | "stats";

export interface Task {
  id: string;
  project_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  position: number;
  due_at: string | null;
  is_overdue: boolean;
  tags: string[];
  /** See shared/lib/repeat. Only on the open task of a repetition. */
  repeat: string | null;
  /** Null follows the usual choice of the account. */
  reminder: ReminderChoice | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskListResponse {
  items: Task[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface TaskFilters {
  search: string;
  tag: string;
  overdue: boolean;
  sort: TaskSort;
  view: ViewMode;
}

export const COLUMNS: ReadonlyArray<{
  status: TaskStatus;
  labelKey: "tasks.columns.todo" | "tasks.columns.doing" | "tasks.columns.done";
  titleKey: "tasks.columns.todoTitle" | "tasks.columns.doingTitle" | "tasks.columns.doneTitle";
}> = [
  { status: "todo", labelKey: "tasks.columns.todo", titleKey: "tasks.columns.todoTitle" },
  { status: "doing", labelKey: "tasks.columns.doing", titleKey: "tasks.columns.doingTitle" },
  { status: "done", labelKey: "tasks.columns.done", titleKey: "tasks.columns.doneTitle" },
];

export const SORT_OPTIONS: ReadonlyArray<{
  value: TaskSort;
  labelKey:
    | "tasks.sort.position"
    | "tasks.sort.due_asc"
    | "tasks.sort.due_desc"
    | "tasks.sort.created_desc"
    | "tasks.sort.title_asc";
}> = [
  { value: "position", labelKey: "tasks.sort.position" },
  { value: "due_asc", labelKey: "tasks.sort.due_asc" },
  { value: "due_desc", labelKey: "tasks.sort.due_desc" },
  { value: "created_desc", labelKey: "tasks.sort.created_desc" },
  { value: "title_asc", labelKey: "tasks.sort.title_asc" },
];
