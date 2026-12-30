import { NOTES_TABLE } from "./notes";

/** The part of expo-sqlite the app uses. Tests plug Node's SQLite in its place. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  closeAsync(): Promise<void>;
}

export type SqlValue = string | number | null;

const MIGRATIONS = [
  `CREATE TABLE projects (
     id TEXT PRIMARY KEY, name TEXT NOT NULL,
     color_todo TEXT, color_doing TEXT, color_done TEXT,
     created_at TEXT NOT NULL
   );
   CREATE TABLE tasks (
     id TEXT PRIMARY KEY, project_id TEXT, title TEXT NOT NULL, description TEXT NOT NULL,
     status TEXT NOT NULL, position INTEGER NOT NULL, due_at TEXT, tags TEXT NOT NULL,
     deleted_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
   );
   CREATE INDEX tasks_board ON tasks (project_id, status, position);
   CREATE TABLE outbox (
     seq INTEGER PRIMARY KEY AUTOINCREMENT, op TEXT NOT NULL, error TEXT
   );
   CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  // Only on this phone: the site has no reminders. No row means the phone's usual choice.
  `CREATE TABLE reminders (task_id TEXT PRIMARY KEY, choice TEXT NOT NULL);`,
  // A reminder put off by an hour. It lapses when the due date changes.
  `CREATE TABLE snoozes (task_id TEXT PRIMARY KEY, due_at TEXT NOT NULL, until TEXT NOT NULL);`,
  `ALTER TABLE tasks ADD COLUMN repeat TEXT; ALTER TABLE tasks ADD COLUMN series TEXT;`,
];

export async function migrate(db: Db): Promise<void> {
  const [row] = await db.getAllAsync<{ user_version: number }>("PRAGMA user_version", []);
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.execAsync(
      `BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`,
    );
  }
  await db.execAsync(NOTES_TABLE);
}
