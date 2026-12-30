import type { TaskStatus } from "@web/features/tasks/types";

export type { TaskStatus };

export interface Project {
  id: string;
  /** Empty for the automatic first project. */
  name: string;
  color_todo: string | null;
  color_doing: string | null;
  color_done: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  project_id: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  position: number;
  due_at: string | null;
  tags: string[];
  /** See web/src/shared/lib/repeat. Only on the open task of a repetition. */
  repeat: string | null;
  /** Shared by the tasks of one repetition, from the first completion on. */
  series: string | null;
  /** In minutes before the due date. Null follows the usual ones of the account. */
  reminders: number[] | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

/** A reminder put off until later, for the due date it was about. Kept only on this phone. */
export interface Snooze {
  due_at: string;
  until: string;
}

/** A handwritten note without its strokes, to tell whether the copy on the phone is current. */
export interface NoteHead {
  id: string;
  task_id: string;
  version: string;
  created_at: string;
}

/** The answer of GET /sync. */
export interface Snapshot {
  user: User & { reminders: number[] };
  projects: Project[];
  tasks: Task[];
  /** Missing when the API is older than the notes. */
  notes?: NoteHead[];
}

export type ProjectChanges = Partial<Omit<Project, "id" | "created_at">>;

export interface TaskFields {
  title: string;
  description: string;
  status: TaskStatus;
  due_at: string | null;
  tags: string[];
  repeat: string | null;
  reminders: number[] | null;
}
