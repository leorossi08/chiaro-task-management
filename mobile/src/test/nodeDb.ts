import { DatabaseSync } from "node:sqlite";
import type { Db } from "@/data/db";

/** A real SQLite in memory, with the same interface the phone has. */
export function nodeDb(): Db {
  const db = new DatabaseSync(":memory:");
  return {
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, params) => db.prepare(sql).run(...params),
    getAllAsync: async <T>(sql: string, params: (string | number | null)[]) =>
      db.prepare(sql).all(...params) as T[],
    closeAsync: async () => db.close(),
  };
}
