import { NOTES_TABLE } from "./notes";

/** The part of expo-sqlite the app uses. Tests plug Node's SQLite in its place. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  closeAsync(): Promise<void>;
}

export type SqlValue = string | number | null;

/** What version 0.4 called each choice, as the list that took its place. */
const minutesOf = (choice: string) =>
  `CASE ${choice} WHEN 'off' THEN '[]' WHEN 'onTime' THEN '[0]' WHEN 'tenMinutes' THEN '[10]'
     WHEN 'oneHour' THEN '[60]' WHEN 'oneDay' THEN '[1440]' END`;

const movePending = (parent: string) =>
  `UPDATE outbox
     SET op = json_set(json_remove(op, '${parent}.reminder'), '${parent}.reminders',
                       json(${minutesOf(`json_extract(op, '${parent}.reminder')`)}))
     WHERE json_type(op, '${parent}.reminder') IS NOT NULL;`;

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
  `CREATE TABLE reminders (task_id TEXT PRIMARY KEY, choice TEXT NOT NULL);`,
  // A reminder put off by an hour. It lapses when the due date changes.
  `CREATE TABLE snoozes (task_id TEXT PRIMARY KEY, due_at TEXT NOT NULL, until TEXT NOT NULL);`,
  `ALTER TABLE tasks ADD COLUMN repeat TEXT; ALTER TABLE tasks ADD COLUMN series TEXT;`,
  // Reminders belong to the account now. What was chosen on this phone goes to the API.
  `ALTER TABLE tasks ADD COLUMN reminder TEXT;
   UPDATE tasks SET reminder = (SELECT choice FROM reminders WHERE task_id = id);
   INSERT INTO outbox (op)
     SELECT json_object('type', 'task.update', 'id', id, 'at', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
                        'changes', json_object('reminder', reminder))
     FROM tasks WHERE reminder IS NOT NULL AND deleted_at IS NULL;
   DROP TABLE reminders;`,
  // Several reminders on a task, in minutes. The changes still waiting to be sent follow.
  `ALTER TABLE tasks ADD COLUMN reminders TEXT;
   UPDATE tasks SET reminders = ${minutesOf("reminder")};
   ALTER TABLE tasks DROP COLUMN reminder;
   ${["$.changes", "$.fields", "$"].map(movePending).join("\n")}
   INSERT OR REPLACE INTO meta
     SELECT 'reminders', ${minutesOf("value")} FROM meta WHERE key = 'reminder';
   DELETE FROM meta WHERE key = 'reminder';`,
];

/** `target` is for tests that need an older database. */
export async function migrate(db: Db, target = MIGRATIONS.length): Promise<void> {
  const [row] = await db.getAllAsync<{ user_version: number }>("PRAGMA user_version", []);
  for (let version = row?.user_version ?? 0; version < target; version++) {
    await db.execAsync(
      `BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`,
    );
  }
  await db.execAsync(NOTES_TABLE);
}
