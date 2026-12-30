import type { Stroke } from "@web/features/notes/strokes";
import type { Db } from "./db";
import type { NoteHead } from "./types";

/**
 * Created outside the numbered migrations: the notes grow in a branch of their own.
 * - `strokes`: null while the note was not downloaded, and "[]" for a deleted one.
 * - `version`: the one of `strokes`, chosen by who saved them.
 * - `wanted`: the version the account has. When it is another one, the note is downloaded.
 * - `error`: why the API did not take the last version.
 */
export const NOTES_TABLE = `CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL, strokes TEXT, version TEXT, wanted TEXT,
  unsent INTEGER NOT NULL, error TEXT, created_at TEXT NOT NULL
);`;

export interface StoredNote {
  id: string;
  /** Null while it was not downloaded. */
  strokes: Stroke[] | null;
}

export interface NoteToSend {
  id: string;
  task_id: string;
  version: string;
  /** Empty when the note was deleted. */
  strokes: Stroke[];
}

type Read = <T>(work: () => Promise<T>) => Promise<T>;
type Change = (work: () => Promise<unknown>, outgoing?: boolean) => Promise<void>;

/**
 * The handwritten notes. They do not go through the outbox: a note is saved many times while it
 * is written, and only the last version matters.
 */
export class NoteStore {
  private readonly db: Db;
  private readonly read: Read;
  private readonly change: Change;
  /** Notes with something unsent whose task was deleted on the site. */
  lost = 0;

  constructor(db: Db, read: Read, change: Change) {
    this.db = db;
    this.read = read;
    this.change = change;
  }

  of(taskId: string): Promise<StoredNote[]> {
    return this.read(async () => {
      const rows = await this.db.getAllAsync<{ id: string; strokes: string | null }>(
        `SELECT id, strokes FROM notes WHERE task_id = ? AND strokes IS NOT '[]'
         ORDER BY created_at, id`,
        [taskId],
      );
      return rows.map(({ id, strokes }) => ({ id, strokes: strokes === null ? null : parse(strokes) }));
    });
  }

  /** Kept on the phone at once. It leaves in the next sync, or right after `send`. */
  save(note: NoteToSend, at: string): Promise<void> {
    const { id, task_id, version, strokes } = note;
    return this.change(async () => {
      if (strokes.length > 0) {
        await this.db.runAsync(
          `INSERT OR IGNORE INTO notes (id, task_id, unsent, created_at) VALUES (?, ?, 1, ?)`,
          [id, task_id, at],
        );
      }
      await this.db.runAsync(
        "UPDATE notes SET strokes = ?, version = ?, unsent = 1, error = NULL WHERE id = ?",
        [JSON.stringify(strokes), version, id],
      );
    });
  }

  send(): Promise<void> {
    return this.change(async () => undefined, true);
  }

  unsent(): Promise<{ count: number; error: string | null }> {
    return this.read(async () => {
      const [row] = await this.db.getAllAsync<{ count: number; error: string | null }>(
        "SELECT COUNT(*) AS count, MAX(error) AS error FROM notes WHERE unsent = 1",
        [],
      );
      return row ?? { count: 0, error: null };
    });
  }

  /** Whether some version was never tried. */
  async hasNew(): Promise<boolean> {
    return (await this.idsWhere("unsent = 1 AND error IS NULL")).length > 0;
  }

  waiting = () => this.idsWhere("unsent = 1");

  /** Null when it left the list meanwhile. */
  toSend(id: string): Promise<NoteToSend | null> {
    return this.read(async () => {
      const [row] = await this.db.getAllAsync<Omit<NoteToSend, "strokes"> & { strokes: string }>(
        "SELECT id, task_id, version, strokes FROM notes WHERE id = ? AND unsent = 1",
        [id],
      );
      return row ? { ...row, strokes: parse(row.strokes) } : null;
    });
  }

  /** What was written while this version was on its way stays in the queue. */
  sent({ id, version }: NoteToSend): Promise<void> {
    return this.change(async () => {
      await this.db.runAsync(
        "DELETE FROM notes WHERE id = ? AND version = ? AND strokes = '[]'",
        [id, version],
      );
      await this.db.runAsync(
        "UPDATE notes SET unsent = 0, error = NULL, wanted = version WHERE id = ? AND version = ?",
        [id, version],
      );
    });
  }

  refused({ id, version }: NoteToSend, error: string): Promise<void> {
    return this.change(() =>
      this.db.runAsync("UPDATE notes SET error = ? WHERE id = ? AND version = ?", [error, id, version]),
    );
  }

  missing = () => this.idsWhere("unsent = 0 AND wanted IS NOT version");

  received({ id, version, strokes }: NoteHead & { strokes: Stroke[] }): Promise<void> {
    return this.change(() =>
      this.db.runAsync(
        "UPDATE notes SET strokes = ?, version = ?, wanted = ? WHERE id = ? AND unsent = 0",
        [JSON.stringify(strokes), version, version, id],
      ),
    );
  }

  private idsWhere(condition: string): Promise<string[]> {
    return this.read(async () => {
      const rows = await this.db.getAllAsync<{ id: string }>(
        `SELECT id FROM notes WHERE ${condition} ORDER BY created_at, id`,
        [],
      );
      return rows.map(({ id }) => id);
    });
  }
}

const parse = (strokes: string) => JSON.parse(strokes) as Stroke[];

// The functions below run inside a transaction of who calls them.

/** Takes the list of the account, except over what was not sent yet. */
export async function applyHeads(db: Db, heads: NoteHead[]): Promise<void> {
  const kept = new Set(heads.map(({ id }) => id));
  const rows = await db.getAllAsync<{ id: string }>("SELECT id FROM notes WHERE unsent = 0", []);
  for (const { id } of rows) {
    if (!kept.has(id)) await db.runAsync("DELETE FROM notes WHERE id = ?", [id]);
  }
  for (const { id, task_id, version, created_at } of heads) {
    await db.runAsync(
      `INSERT INTO notes (id, task_id, wanted, unsent, created_at) VALUES (?, ?, ?, 0, ?)
       ON CONFLICT (id) DO UPDATE SET wanted = excluded.wanted, created_at = excluded.created_at`,
      [id, task_id, version, created_at],
    );
  }
}

/** The next task of a repetition starts with the same notes. The API makes the same copy. */
export async function copyNotes(
  db: Db,
  from: string,
  to: string,
  copyId: (id: string) => string,
): Promise<void> {
  const rows = await db.getAllAsync<{ id: string }>(
    "SELECT id FROM notes WHERE task_id = ? AND strokes IS NOT NULL AND strokes <> '[]'",
    [from],
  );
  for (const { id } of rows) {
    await db.runAsync(
      `INSERT OR IGNORE INTO notes (id, task_id, strokes, version, unsent, created_at)
         SELECT ?, ?, strokes, version, 1, created_at FROM notes WHERE id = ?`,
      [copyId(id), to, id],
    );
  }
}

/** Notes go with their task. Answers how many had something unsent. */
export async function dropOrphans(db: Db): Promise<number> {
  const orphan = "task_id NOT IN (SELECT id FROM tasks)";
  const [row] = await db.getAllAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM notes WHERE unsent = 1 AND strokes <> '[]' AND ${orphan}`,
    [],
  );
  await db.runAsync(`DELETE FROM notes WHERE ${orphan}`, []);
  return row?.count ?? 0;
}
