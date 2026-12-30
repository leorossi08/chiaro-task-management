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
  const kept = new Map((await store.tasks()).map(({ id, reminders }) => [id, reminders]));
  expect(kept).toEqual(new Map([["chosen", [60]], ["usual", null], ["trash", []]]));
  expect((await store.outbox()).map(({ op }) => toApiCall(op))).toEqual([
    { method: "PATCH", path: "/tasks/chosen", body: { reminders: [60] } },
  ]);
});

it("turns the single reminder into a list, also in what was not sent yet", async () => {
  const db = nodeDb();
  await migrate(db, 5);
  const queue = (op: object) => db.runAsync("INSERT INTO outbox (op) VALUES (?)", [JSON.stringify(op)]);
  await queue({ type: "user.update", id: "me", reminder: "tenMinutes" });
  await queue({ type: "task.create", id: "a", fields: { title: "a", reminder: "off" } });
  await queue({ type: "task.update", id: "a", changes: { reminder: null } });
  await queue({ type: "task.update", id: "a", changes: { title: "b" } });
  await db.runAsync("INSERT INTO meta VALUES ('reminder', 'tenMinutes')", []);

  const store = await Store.open(db);
  expect(await store.usualReminders()).toEqual([10]);
  expect((await store.outbox()).map(({ op }) => op)).toEqual([
    { type: "user.update", id: "me", reminders: [10] },
    { type: "task.create", id: "a", fields: { title: "a", reminders: [] } },
    { type: "task.update", id: "a", changes: { reminders: null } },
    { type: "task.update", id: "a", changes: { title: "b" } },
  ]);
});
