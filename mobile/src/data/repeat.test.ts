import { beforeEach, expect, it } from "vitest";
import { project, task } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { followingId, toApiCall, type Op } from "./ops";
import { Store } from "./store";
import type { Snapshot } from "./types";

const at = "2027-01-04T12:00:00.000Z";
const second = "2027-01-05T12:00:00.000Z";
const third = "2027-01-06T12:00:00.000Z";
const first = "0b6f0a5e-3c1d-4a5b-9c7d-0000000000ff";
const user = { id: "u1", name: "Ana", email: "ana@chiaro.app", reminder: "onTime" as const };
const daily = task({ id: first, title: "Remédio", due_at: at, repeat: "daily", tags: ["saúde"] });
const snapshot: Snapshot = { user, projects: [project("p1")], tasks: [daily] };
let store: Store;

beforeEach(async () => {
  store = await Store.open(nodeDb());
  await store.replaceWith(snapshot, null, at);
});

const finish = (id: string, next_due_at: string): Op => ({
  type: "task.move",
  id,
  at,
  status: "done",
  position: 0,
  next_due_at,
});
const statuses = async () => (await store.tasks()).map(({ id, status }) => [id, status]);

it("counts the next id like the API", () => {
  expect(followingId(first)).toBe("0b6f0a5e-3c1d-4a5b-9c7d-000000000100");
  expect(followingId("0b6f0a5e-3c1d-4a5b-9c7d-ffffffffffff")).toBe(
    "0b6f0a5e-3c1d-4a5b-9c7d-000000000000",
  );
});

it("leaves the next one in the place of the completed one, with its reminder", async () => {
  await store.write({ type: "task.update", id: first, at, changes: { reminder: "oneHour" } });
  await store.write(finish(first, second));
  const next = followingId(first);
  const tasks = new Map((await store.tasks()).map((entry) => [entry.id, entry]));
  expect(tasks.get(first)).toMatchObject({ status: "done", repeat: null, series: first });
  expect(tasks.get(next)).toMatchObject({
    title: "Remédio",
    status: "todo",
    due_at: second,
    repeat: "daily",
    series: first,
    tags: ["saúde"],
    deleted_at: null,
    reminder: "oneHour",
  });
});

it("keeps only the latest completed one", async () => {
  const next = followingId(first);
  await store.write(finish(first, second), finish(next, third));
  expect(new Map((await statuses()) as [string, string][])).toEqual(
    new Map([
      [next, "done"],
      [followingId(next), "todo"],
    ]),
  );
});

it("gives the same result when a download comes before the sending", async () => {
  await store.write(finish(first, second));
  const before = await store.tasks();
  await store.replaceWith(snapshot, null, at);
  expect(await store.tasks()).toEqual(before);
});

it("completes through an edit and ignores the other columns", async () => {
  await store.write({ ...finish(first, second), status: "doing" } as Op);
  expect(await statuses()).toEqual([[first, "doing"]]);
  const changes = { status: "done" } as const;
  await store.write({ type: "task.update", id: first, at, changes, next_due_at: second });
  expect(await statuses()).toHaveLength(2);
});

it("forgets the rule together with the due date", async () => {
  await store.write({ type: "task.update", id: first, at, changes: { due_at: null } });
  expect((await store.tasks())[0]?.repeat).toBeNull();
});

it("tells the API the next date, and when there is no rule any more", () => {
  expect(toApiCall(finish(first, second)).body).toEqual({
    status: "done",
    position: 0,
    completed_at: at,
    next_due_at: second,
  });
  const cleared: Op = { type: "task.update", id: first, at, changes: { repeat: null } };
  expect(toApiCall(cleared).body).toMatchObject({ clear_repeat: true });
});
