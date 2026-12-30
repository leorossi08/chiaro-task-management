import { beforeEach, expect, it } from "vitest";
import { Store } from "@/data/store";
import { nodeDb } from "@/test/nodeDb";
import { answerReminder } from "./answer";

const now = new Date("2027-01-13T10:00:00.000Z");
let store: Store;

beforeEach(async () => {
  store = await Store.open(nodeDb());
  const fields = { title: "Luz", description: "", status: "todo" as const, tags: [], repeat: null, reminders: null };
  await store.write({
    type: "task.create",
    id: "a",
    at: now.toISOString(),
    project_id: "p1",
    fields: { ...fields, due_at: "2027-01-13T10:00:00Z" },
  });
});

it("finishes the task and queues it for the API, once", async () => {
  await answerReminder(store, "finish", "a", now);
  await answerReminder(store, "finish", "a", now);
  expect((await store.tasks())[0]?.status).toBe("done");
  expect((await store.outbox()).map(({ op }) => op.type)).toEqual(["task.create", "task.move"]);
});

it("snoozes only on this phone, for one hour", async () => {
  const { outgoing } = store;
  await answerReminder(store, "snooze", "a", now);
  expect([...(await store.snoozes())]).toEqual([
    ["a", { due_at: "2027-01-13T10:00:00Z", until: "2027-01-13T11:00:00.000Z" }],
  ]);
  expect(store.outgoing).toBe(outgoing);
});

it("ignores a task that is gone", async () => {
  await answerReminder(store, "snooze", "x", now);
  await answerReminder(store, "finish", "x", now);
  expect((await store.snoozes()).size).toBe(0);
});
