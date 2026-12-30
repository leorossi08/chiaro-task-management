import { expect, it } from "vitest";
import { nodeDb } from "@/test/nodeDb";
import { migrate } from "./db";
import { toApiCall } from "./ops";
import { Store } from "./store";

it("moves the reminders chosen on this phone to the account", async () => {
  const db = nodeDb();
  await migrate(db, 4);
  const add = (id: string, deleted: string | null) =>
    db.runAsync(
      `INSERT INTO tasks (id, title, description, status, position, tags, deleted_at, created_at, updated_at)
       VALUES (?, ?, '', 'todo', 0, '[]', ?, '', '')`,
      [id, id, deleted],
    );
  await add("chosen", null);
  await add("usual", null);
  await add("trash", "2027-01-01T00:00:00Z");
  await db.runAsync("INSERT INTO reminders VALUES ('chosen', 'oneHour'), ('trash', 'off')", []);

  const store = await Store.open(db);
  const kept = new Map((await store.tasks()).map(({ id, reminder }) => [id, reminder]));
  expect(kept).toEqual(new Map([["chosen", "oneHour"], ["usual", null], ["trash", "off"]]));
  expect((await store.outbox()).map(({ op }) => toApiCall(op))).toEqual([
    { method: "PATCH", path: "/tasks/chosen", body: { reminder: "oneHour" } },
  ]);
});
