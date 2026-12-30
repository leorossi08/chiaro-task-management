import { migrate, type Db } from "./db";
import { applyHeads, dropOrphans, NoteStore } from "./notes";
import { applyOp, type Op } from "./ops";
import type { Project, ReminderChoice, Snapshot, Snooze, Task } from "./types";

export interface OutboxItem {
  seq: number;
  op: Op;
  /** Set when the API understood the change and refused it. */
  error: string | null;
  /** What the change is about, for the list of pending changes. */
  title: string;
}

interface OutboxRow {
  seq: number;
  op: string;
  error: string | null;
}

/** The local copy. Screens read and write here and never wait for the network. */
export class Store {
  private readonly db: Db;
  readonly notes: NoteStore;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly listeners = new Set<() => void>();
  /** Goes up at each change, so that screens know when to read again. */
  revision = 0;
  /** Goes up only when there may be something to send or to download again. */
  outgoing = 0;

  private constructor(db: Db) {
    this.db = db;
    this.notes = new NoteStore(
      db,
      (work) => this.exclusive(work),
      (work, outgoing) => this.local(work, outgoing),
    );
  }

  static async open(db: Db): Promise<Store> {
    await migrate(db);
    return new Store(db);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async close(): Promise<void> {
    await this.exclusive(() => this.db.closeAsync());
  }

  projects(): Promise<Project[]> {
    return this.exclusive(() =>
      this.db.getAllAsync<Project>("SELECT * FROM projects ORDER BY created_at, id", []),
    );
  }

  tasks(): Promise<Task[]> {
    return this.exclusive(async () => {
      const rows = await this.db.getAllAsync<Omit<Task, "tags"> & { tags: string }>(
        "SELECT * FROM tasks ORDER BY position, created_at",
        [],
      );
      return rows.map((row) => ({ ...row, tags: JSON.parse(row.tags) as string[] }));
    });
  }

  outbox(): Promise<OutboxItem[]> {
    return this.exclusive(async () => {
      const items = await this.readOutbox();
      const names = await this.db.getAllAsync<{ id: string; title: string }>(
        "SELECT id, title FROM tasks UNION ALL SELECT id, name FROM projects",
        [],
      );
      const titles = new Map(names.map((row) => [row.id, row.title]));
      return items.map((item) => ({ ...item, title: titles.get(item.op.id) ?? "" }));
    });
  }

  /** What was chosen for single tasks, by task id. */
  reminders(): Promise<Map<string, ReminderChoice>> {
    return this.exclusive(async () => {
      const rows = await this.db.getAllAsync<{ task_id: string; choice: ReminderChoice }>(
        "SELECT * FROM reminders",
        [],
      );
      return new Map(rows.map((row) => [row.task_id, row.choice]));
    });
  }

  /** Null goes back to the phone's usual choice. */
  setReminder(taskId: string, choice: ReminderChoice | null): Promise<void> {
    return this.local(() =>
      choice === null
        ? this.db.runAsync("DELETE FROM reminders WHERE task_id = ?", [taskId])
        : this.db.runAsync("INSERT OR REPLACE INTO reminders VALUES (?, ?)", [taskId, choice]),
    );
  }

  /** By task id. */
  snoozes(): Promise<Map<string, Snooze>> {
    return this.exclusive(async () => {
      const rows = await this.db.getAllAsync<Snooze & { task_id: string }>(
        "SELECT * FROM snoozes",
        [],
      );
      return new Map(rows.map(({ task_id, due_at, until }) => [task_id, { due_at, until }]));
    });
  }

  snooze(taskId: string, dueAt: string, until: string): Promise<void> {
    return this.local(() =>
      this.db.runAsync("INSERT OR REPLACE INTO snoozes VALUES (?, ?, ?)", [taskId, dueAt, until]),
    );
  }

  meta(key: string): Promise<string | null> {
    return this.exclusive(async () => {
      const [row] = await this.db.getAllAsync<{ value: string }>(
        "SELECT value FROM meta WHERE key = ?",
        [key],
      );
      return row?.value ?? null;
    });
  }

  setMeta(key: string, value: string): Promise<void> {
    return this.local(() => this.writeMeta(key, value));
  }

  /** Changes the local copy and queues the same change for the API, both or neither. */
  write(...ops: Op[]): Promise<void> {
    return this.transaction(async () => {
      for (const op of ops) {
        await applyOp(this.db, op);
        await this.db.runAsync("INSERT INTO outbox (op) VALUES (?)", [JSON.stringify(op)]);
      }
    });
  }

  /**
   * The next change to send. What depends on a refused change waits with it: a task cannot be
   * edited before it exists, nor be created in a project that was refused.
   */
  async nextToSend(): Promise<{ seq: number; op: Op } | null> {
    const items = await this.exclusive(() => this.readOutbox());
    const stuck = new Set<string>();
    for (const { seq, op, error } of items) {
      const blocked =
        stuck.has(op.id) || (op.type === "task.create" && stuck.has(op.project_id));
      if (error === null && !blocked) return { seq, op };
      stuck.add(op.id);
    }
    return null;
  }

  sent(seq: number): Promise<void> {
    return this.transaction(async () => {
      await this.db.runAsync("DELETE FROM outbox WHERE seq = ?", [seq]);
      await this.forgetTag();
    });
  }

  refused(seq: number, error: string): Promise<void> {
    return this.transaction(async () => {
      await this.db.runAsync("UPDATE outbox SET error = ? WHERE seq = ?", [error, seq]);
      await this.forgetTag();
    });
  }

  retry(seq: number): Promise<void> {
    return this.transaction(() =>
      this.db.runAsync("UPDATE outbox SET error = NULL WHERE seq = ?", [seq]),
    );
  }

  /**
   * Gives up on every queued change to an item. Undoing a creation takes along what was
   * created inside it. The next download puts back what the server has.
   */
  discard(id: string): Promise<void> {
    return this.transaction(async () => {
      const items = await this.readOutbox();
      const gone = new Set([id]);
      const created = new Set<string>();
      for (const { op } of items) {
        if (op.type === "task.create" && gone.has(op.project_id)) gone.add(op.id);
        if (gone.has(op.id) && op.type.endsWith(".create")) created.add(op.id);
      }
      for (const { seq, op } of items) {
        if (gone.has(op.id)) await this.db.runAsync("DELETE FROM outbox WHERE seq = ?", [seq]);
      }
      for (const createdId of created) {
        await this.db.runAsync("DELETE FROM tasks WHERE id = ?", [createdId]);
        await this.db.runAsync("DELETE FROM projects WHERE id = ?", [createdId]);
      }
      await dropOrphans(this.db);
      await this.forgetTag();
    });
  }

  /** For tasks created in a project that the site deleted meanwhile. */
  reassign(taskId: string, projectId: string): Promise<void> {
    return this.transaction(async () => {
      for (const { seq, op } of await this.readOutbox()) {
        if (op.id !== taskId || op.type !== "task.create") continue;
        await this.db.runAsync("UPDATE outbox SET op = ?, error = NULL WHERE seq = ?", [
          JSON.stringify({ ...op, project_id: projectId }),
          seq,
        ]);
        await this.db.runAsync("UPDATE tasks SET project_id = ? WHERE id = ?", [projectId, taskId]);
      }
    });
  }

  /** Forgets a project the API just deleted, with its tasks and their queued changes. */
  removeProject(projectId: string): Promise<void> {
    return this.transaction(async () => {
      const rows = await this.db.getAllAsync<{ id: string }>(
        "SELECT id FROM tasks WHERE project_id = ?",
        [projectId],
      );
      const gone = new Set([projectId, ...rows.map((row) => row.id)]);
      for (const { seq, op } of await this.readOutbox()) {
        if (gone.has(op.id)) await this.db.runAsync("DELETE FROM outbox WHERE seq = ?", [seq]);
      }
      await this.db.runAsync("DELETE FROM tasks WHERE project_id = ?", [projectId]);
      await dropOrphans(this.db);
      await this.db.runAsync("DELETE FROM projects WHERE id = ?", [projectId]);
      await this.forgetTag();
    });
  }

  /** Takes the server's copy and repeats on top of it what was not sent yet. */
  replaceWith(snapshot: Snapshot, etag: string | null, now: string): Promise<void> {
    return this.transaction(async () => {
      await this.db.runAsync("DELETE FROM projects", []);
      await this.db.runAsync("DELETE FROM tasks", []);
      for (const p of snapshot.projects) {
        await this.db.runAsync("INSERT INTO projects VALUES (?, ?, ?, ?, ?, ?)", [
          p.id,
          p.name,
          p.color_todo,
          p.color_doing,
          p.color_done,
          p.created_at,
        ]);
      }
      for (const t of snapshot.tasks) {
        await this.db.runAsync("INSERT INTO tasks VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
          t.id,
          t.project_id,
          t.title,
          t.description,
          t.status,
          t.position,
          t.due_at,
          JSON.stringify(t.tags),
          t.deleted_at,
          t.created_at,
          t.updated_at,
          t.repeat ?? null,
          t.series ?? null,
        ]);
      }
      if (snapshot.notes) await applyHeads(this.db, snapshot.notes);
      for (const { op } of await this.readOutbox()) await applyOp(this.db, op);
      this.notes.lost += await dropOrphans(this.db);
      for (const table of ["reminders", "snoozes"]) {
        await this.db.runAsync(
          `DELETE FROM ${table} WHERE task_id NOT IN (SELECT id FROM tasks)`,
          [],
        );
      }
      await this.writeMeta("etag", etag ?? "");
      await this.writeMeta("synced_at", now);
    });
  }

  private async readOutbox(): Promise<{ seq: number; op: Op; error: string | null }[]> {
    const rows = await this.db.getAllAsync<OutboxRow>("SELECT * FROM outbox ORDER BY seq", []);
    return rows.map((row) => ({ ...row, op: JSON.parse(row.op) as Op }));
  }

  private async writeMeta(key: string, value: string) {
    await this.db.runAsync("INSERT OR REPLACE INTO meta VALUES (?, ?)", [key, value]);
  }

  /** The local copy may now differ from the last download, so the next one must be complete. */
  private forgetTag() {
    return this.db.runAsync("DELETE FROM meta WHERE key = 'etag'", []);
  }

  private transaction(work: () => Promise<unknown>): Promise<void> {
    return this.local(work, true);
  }

  /** For what never leaves the phone, unless told otherwise. */
  private async local(work: () => Promise<unknown>, outgoing = false): Promise<void> {
    await this.exclusive(async () => {
      await this.db.execAsync("BEGIN IMMEDIATE");
      try {
        await work();
        await this.db.execAsync("COMMIT");
      } catch (err) {
        await this.db.execAsync("ROLLBACK");
        throw err;
      }
    });
    this.revision += 1;
    if (outgoing) this.outgoing += 1;
    this.listeners.forEach((listener) => listener());
  }

  /** One at a time: a read in the middle of a transaction would see half of a change. */
  private exclusive<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => undefined);
    return next;
  }
}
