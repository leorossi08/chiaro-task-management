export type TaskStatus = "todo" | "doing" | "done";

export type TaskSort = "position" | "due_asc" | "due_desc" | "created_desc" | "title_asc";

export type ViewMode = "board" | "trash";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  position: number;
  due_at: string | null;
  is_overdue: boolean;
  tags: string[];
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

export const COLUMNS: ReadonlyArray<{ status: TaskStatus; label: string }> = [
  { status: "todo", label: "A FAZER" },
  { status: "doing", label: "FAZENDO" },
  { status: "done", label: "FEITO" },
];

export const SORT_OPTIONS: ReadonlyArray<{ value: TaskSort; label: string }> = [
  { value: "position", label: "Ordem manual" },
  { value: "due_asc", label: "Prazo (mais próximo)" },
  { value: "due_desc", label: "Prazo (mais distante)" },
  { value: "created_desc", label: "Mais recentes" },
  { value: "title_asc", label: "Título (A–Z)" },
];
