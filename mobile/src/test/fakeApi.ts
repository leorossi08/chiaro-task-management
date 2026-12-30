import type {
  NoteHead,
  Project,
  ReminderChoice,
  Snapshot,
  Task,
  TaskStatus,
} from "@/data/types";
import type { Stroke } from "@/features/notes/strokes";
import { ApiError, type ApiRequest, type Send } from "@/sync/api";

type Input = Task & Project & { project_id: string };
type Failure = "offline" | "lost answer" | ApiError;

/** Follows the rules of the real API that matter to the sync. */
export class FakeApi {
  projects: Project[] = [project("p1")];
  tasks: Task[] = [];
  focus = new Map<string, unknown>();
  /** Null for an API that is older than the notes. */
  notes: (NoteHead & { strokes: Stroke[] })[] | null = [];
  reminder: ReminderChoice = "onTime";
  maxTasks = 100;
  received: ApiRequest[] = [];
  /** One entry for each coming request; null lets it through. */
  failures: (Failure | null)[] = [];
  /** Runs while a request is on its way. */
  during: (() => Promise<void>) | null = null;

  send: Send = async <T>(request: ApiRequest) => {
    const failure = this.failures.shift() ?? null;
    if (failure === "offline") throw new ApiError(0, "network_error");
    if (failure instanceof ApiError) throw failure;
    this.received.push(request);
    const answer = this.answer(request);
    const during = this.during;
    this.during = null;
    await during?.();
    if (failure === "lost answer") throw new ApiError(0, "network_error");
    return { status: 200, etag: null, data: undefined, ...answer } as {
      status: number;
      etag: string | null;
      data: T;
    };
  };

  titles(status: TaskStatus, projectId = "p1"): string[] {
    return this.column(status, projectId).map((task) => task.title);
  }

  paths(): string[] {
    return this.received.map(({ method = "GET", path }) => `${method} ${path}`);
  }

  private column(status: TaskStatus, projectId: string | null): Task[] {
    return this.tasks
      .filter((t) => t.status === status && t.project_id === projectId && !t.deleted_at)
      .sort((a, b) => a.position - b.position);
  }

  private answer({ method = "GET", path, body, headers }: ApiRequest): {
    status?: number;
    etag?: string;
    data?: unknown;
  } {
    const input = body as Input;
    const [, resource, id, action] = path.split("/");
    if (resource === "sync") {
      const data: Snapshot = structuredClone({
        user: { id: "u1", name: "Ana", email: "ana@chiaro.app", reminder: this.reminder },
        projects: this.projects,
        tasks: this.tasks,
        notes: this.notes?.map(({ strokes: _, ...head }) => head),
      });
      const etag = JSON.stringify(data);
      return headers?.["If-None-Match"] === etag ? { status: 304, etag } : { etag, data };
    }
    if (resource === "notes") {
      if (!this.notes) throw new ApiError(404, "unknown_error");
      const stored = this.notes.find((note) => note.id === id);
      if (method === "GET") {
        if (!stored) throw new ApiError(404, "note_not_found");
        return { data: structuredClone(stored) };
      }
      const others = this.notes.filter((note) => note !== stored);
      if (method === "PUT") {
        const { task_id } = body as NoteHead;
        if (!this.tasks.some((t) => t.id === task_id)) throw new ApiError(404, "task_not_found");
        const created_at = stored?.created_at ?? "2027-01-01T00:00:00Z";
        others.push({ ...structuredClone(body as NoteHead & { strokes: Stroke[] }), id: id ?? "", created_at });
      }
      this.notes = others;
      return {};
    }
    if (path === "/auth/me") {
      this.reminder = (body as { reminder: ReminderChoice }).reminder;
      return {};
    }
    if (resource === "focus-sessions" && id) {
      this.focus.set(id, body);
      return {};
    }
    if (resource === "projects") {
      if (method === "POST") {
        if (!this.projects.some((p) => p.id === input.id)) {
          this.projects.push(project(input.id, input.name));
        }
        return {};
      }
      const found = this.projects.find((p) => p.id === id);
      if (!found) throw new ApiError(404, "project_not_found");
      Object.assign(found, input);
      return {};
    }
    if (method === "POST" && !id) {
      if (this.tasks.some((t) => t.id === input.id)) return {};
      if (!this.projects.some((p) => p.id === input.project_id)) {
        throw new ApiError(404, "project_not_found");
      }
      if (this.tasks.length >= this.maxTasks) throw new ApiError(409, "task_limit_reached");
      this.tasks.push(task({ ...input, position: this.column(input.status, input.project_id).length }));
      return {};
    }
    const found = this.tasks.find((t) => t.id === id);
    if (!found || Boolean(found.deleted_at) !== ["restore", "purge"].includes(action ?? "")) {
      throw new ApiError(404, action === "restore" ? "task_not_in_trash" : "task_not_found");
    }
    if (action === "restore") found.deleted_at = null;
    else if (action === "purge") {
      this.tasks = this.tasks.filter((t) => t !== found);
      this.notes = this.notes?.filter((note) => note.task_id !== found.id) ?? null;
    }
    else if (method === "DELETE") found.deleted_at = "2027-01-01T00:00:00Z";
    else if (action === "move") {
      const others = this.column(input.status, found.project_id).filter((t) => t !== found);
      others.splice(input.position, 0, found);
      found.status = input.status;
      others.forEach((t, index) => (t.position = index));
    } else {
      Object.assign(found, input);
    }
    return {};
  }
}

export function project(id: string, name = ""): Project {
  const colors = { color_todo: null, color_doing: null, color_done: null };
  return { id, name, ...colors, created_at: "2027-01-01T00:00:00Z" };
}

export function task(fields: Partial<Task> & { id: string }): Task {
  return {
    project_id: "p1",
    title: fields.id,
    description: "",
    status: "todo",
    position: 0,
    due_at: null,
    tags: [],
    repeat: null,
    reminder: null,
    series: null,
    deleted_at: null,
    created_at: "2027-01-01T00:00:00Z",
    updated_at: "2027-01-01T00:00:00Z",
    ...fields,
  };
}
