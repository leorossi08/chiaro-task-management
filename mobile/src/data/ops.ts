import type { Db } from "./db";
import { copyNotes } from "./notes";
import type { ProjectChanges, TaskFields, TaskStatus } from "./types";

/**
 * A change made on the phone. It is applied to the local copy at once and waits in the outbox
 * until the API accepts it. `at` is when the person did it; the ids are created here, so
 * sending the same change twice never duplicates anything.
 */
export type Op =
  | { type: "project.create"; id: string; at: string; name: string }
  | { type: "project.update"; id: string; at: string; changes: ProjectChanges }
  | { type: "task.create"; id: string; at: string; project_id: string; fields: TaskFields }
  | ({ type: "task.update"; id: string; at: string; changes: Partial<TaskFields> } & Repeats)
  | ({ type: "task.move"; id: string; at: string; status: TaskStatus; position: number } & Repeats)
  /** A pomodoro that reached the end, at `at`. Nothing on the phone shows it, only Performance. */
  | { type: "focus.record"; id: string; at: string; project_id: string | null; seconds: number }
  /** The usual reminders of the account. The id is always "me". */
  | { type: "user.update"; id: "me"; at: string; reminders: number[] }
  | { type: "task.delete" | "task.restore" | "task.purge"; id: string; at: string };

interface Repeats {
  /** When a repeating task that is being completed comes back. */
  next_due_at?: string;
}

export interface ApiCall {
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
}

/** The hour a task entered Done, so that work finished offline counts on the right day. */
function completion(status: TaskStatus | undefined, at: string, next_due_at?: string) {
  if (status !== "done") return {};
  return { completed_at: at, ...(next_due_at ? { next_due_at } : {}) };
}

/**
 * The id of the next task of a repetition, counted from the current one like the API does.
 * Completing the same task here and on the site creates only one.
 */
export function followingId(id: string): string {
  const tail = (BigInt(`0x${id.slice(-12)}`) + 1n) % (1n << 48n);
  return id.slice(0, -12) + tail.toString(16).padStart(12, "0");
}

export function toApiCall(op: Op): ApiCall {
  const task = `/tasks/${op.id}`;
  switch (op.type) {
    case "project.create":
      return { method: "POST", path: "/projects", body: { id: op.id, name: op.name } };
    case "project.update":
      return { method: "PATCH", path: `/projects/${op.id}`, body: op.changes };
    case "task.create":
      return {
        method: "POST",
        path: "/tasks",
        body: {
          id: op.id,
          project_id: op.project_id,
          ...op.fields,
          ...completion(op.fields.status, op.at),
        },
      };
    case "task.update":
      return {
        method: "PATCH",
        path: task,
        body: {
          ...op.changes,
          ...(op.changes.due_at === null ? { clear_due_at: true } : {}),
          ...(op.changes.repeat === null ? { clear_repeat: true } : {}),
          ...(op.changes.reminders === null ? { clear_reminders: true } : {}),
          ...completion(op.changes.status, op.at, op.next_due_at),
        },
      };
    case "task.move":
      return {
        method: "POST",
        path: `${task}/move`,
        body: { status: op.status, position: op.position, ...completion(op.status, op.at, op.next_due_at) },
      };
    case "focus.record": {
      const { project_id, seconds, at } = op;
      const body = { project_id, seconds, ended_at: at };
      return { method: "PUT", path: `/focus-sessions/${op.id}`, body };
    }
    case "user.update":
      return { method: "PATCH", path: "/auth/me", body: { reminders: op.reminders } };
    case "task.delete":
      return { method: "DELETE", path: task };
    case "task.restore":
      return { method: "POST", path: `${task}/restore` };
    case "task.purge":
      return { method: "DELETE", path: `${task}/purge` };
  }
}

/** Where the local copy keeps the usual reminders of the account. */
export const USUAL = "reminders";

/** Lists are kept as text. Null has a meaning of its own for the reminders. */
const list = (values: unknown[] | null) => (values ? JSON.stringify(values) : null);

/** Repeats on the local copy what the API will do. A missing item is simply skipped. */
export async function applyOp(db: Db, op: Op): Promise<void> {
  switch (op.type) {
    case "focus.record":
      return;
    case "user.update":
      await db.runAsync("INSERT OR REPLACE INTO meta VALUES (?, ?)", [
        USUAL,
        list(op.reminders),
      ]);
      return;
    case "project.create":
      await db.runAsync("INSERT OR IGNORE INTO projects (id, name, created_at) VALUES (?, ?, ?)", [
        op.id,
        op.name.trim(),
        op.at,
      ]);
      return;
    case "project.update":
      for (const key of ["name", "color_todo", "color_doing", "color_done"] as const) {
        const value = op.changes[key];
        if (value !== undefined) {
          await db.runAsync(`UPDATE projects SET ${key} = ? WHERE id = ?`, [value, op.id]);
        }
      }
      return;
    case "task.create": {
      const { title, description, status, due_at, tags, repeat, reminders } = op.fields;
      await db.runAsync(
        `INSERT OR IGNORE INTO tasks
           (id, project_id, title, description, status, position, due_at, tags, created_at, updated_at,
            repeat, reminders)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          op.id,
          op.project_id,
          title,
          description,
          status,
          await endOfColumn(db, op.project_id, status),
          due_at,
          JSON.stringify(tags),
          op.at,
          op.at,
          due_at ? (repeat ?? null) : null,
          list(reminders),
        ],
      );
      return;
    }
    case "task.update": {
      const task = await place(db, op.id);
      if (!task || task.deleted_at) return;
      const { status, tags, reminders, ...text } = op.changes;
      for (const key of ["title", "description", "due_at", "repeat"] as const) {
        const value = text[key];
        if (value !== undefined) {
          await db.runAsync(`UPDATE tasks SET ${key} = ? WHERE id = ?`, [value, op.id]);
        }
      }
      await db.runAsync("UPDATE tasks SET repeat = NULL WHERE id = ? AND due_at IS NULL", [op.id]);
      if (tags) await db.runAsync("UPDATE tasks SET tags = ? WHERE id = ?", [list(tags), op.id]);
      if (reminders !== undefined) {
        await db.runAsync("UPDATE tasks SET reminders = ? WHERE id = ?", [list(reminders), op.id]);
      }
      if (status && status !== task.status) {
        await db.runAsync("UPDATE tasks SET status = ?, position = ? WHERE id = ?", [
          status,
          await endOfColumn(db, task.project_id, status),
          op.id,
        ]);
        await passOn(db, op.id, status, op);
      }
      return;
    }
    case "task.move": {
      const task = await place(db, op.id);
      if (!task || task.deleted_at) return;
      const target = await column(db, task.project_id, op.status, op.id);
      target.splice(Math.min(op.position, target.length), 0, op.id);
      await db.runAsync("UPDATE tasks SET status = ? WHERE id = ?", [op.status, op.id]);
      await renumber(db, target);
      if (task.status !== op.status) {
        await renumber(db, await column(db, task.project_id, task.status, op.id));
        await passOn(db, op.id, op.status, op);
      }
      return;
    }
    case "task.delete":
      await db.runAsync("UPDATE tasks SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", [
        op.at,
        op.id,
      ]);
      return;
    case "task.restore": {
      const task = await place(db, op.id);
      if (!task?.deleted_at) return;
      await db.runAsync("UPDATE tasks SET deleted_at = NULL, position = ? WHERE id = ?", [
        await endOfColumn(db, task.project_id, task.status),
        op.id,
      ]);
      return;
    }
    case "task.purge":
      await db.runAsync("DELETE FROM tasks WHERE id = ?", [op.id]);
      await db.runAsync("DELETE FROM notes WHERE task_id = ?", [op.id]);
  }
}

/** A repeating task that enters Done leaves the next one in its place. */
async function passOn(
  db: Db,
  id: string,
  status: TaskStatus,
  { at, next_due_at }: { at: string } & Repeats,
) {
  const [task] = await db.getAllAsync<{ project_id: string | null; series: string }>(
    `SELECT project_id, COALESCE(series, id) AS series FROM tasks
     WHERE id = ? AND repeat IS NOT NULL`,
    [id],
  );
  if (!task || status !== "done" || !next_due_at) return;
  const next = followingId(id);
  // Only the latest completed one stays, or a daily task would fill the board.
  const previous = "series = ? AND status = 'done' AND deleted_at IS NULL AND id <> ?";
  await db.runAsync(
    `DELETE FROM notes WHERE task_id IN (SELECT id FROM tasks WHERE ${previous})`,
    [task.series, id],
  );
  await db.runAsync(`DELETE FROM tasks WHERE ${previous}`, [task.series, id]);
  await db.runAsync(
    `INSERT OR IGNORE INTO tasks
       SELECT ?, project_id, title, description, 'todo', ?, ?, tags, NULL, ?, ?, repeat, ?, reminders
       FROM tasks WHERE id = ?`,
    [next, await endOfColumn(db, task.project_id, "todo"), next_due_at, at, at, task.series, id],
  );
  await db.runAsync("UPDATE tasks SET repeat = NULL, series = ? WHERE id = ?", [task.series, id]);
  await copyNotes(db, id, next, followingId);
}

interface Place {
  project_id: string | null;
  status: TaskStatus;
  deleted_at: string | null;
}

async function place(db: Db, id: string): Promise<Place | undefined> {
  const [row] = await db.getAllAsync<Place>(
    "SELECT project_id, status, deleted_at FROM tasks WHERE id = ?",
    [id],
  );
  return row;
}

async function column(db: Db, project: string | null, status: TaskStatus, except: string) {
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM tasks
     WHERE project_id IS ? AND status = ? AND deleted_at IS NULL AND id <> ?
     ORDER BY position, created_at`,
    [project, status, except],
  );
  return rows.map((row) => row.id);
}

async function renumber(db: Db, ids: string[]) {
  for (const [index, id] of ids.entries()) {
    await db.runAsync("UPDATE tasks SET position = ? WHERE id = ?", [index, id]);
  }
}

async function endOfColumn(db: Db, project: string | null, status: TaskStatus): Promise<number> {
  const [row] = await db.getAllAsync<{ next: number }>(
    `SELECT COALESCE(MAX(position), -1) + 1 AS next FROM tasks
     WHERE project_id IS ? AND status = ? AND deleted_at IS NULL`,
    [project, status],
  );
  return row?.next ?? 0;
}
