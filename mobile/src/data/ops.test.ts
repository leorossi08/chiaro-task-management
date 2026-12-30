import { beforeEach, expect, it } from "vitest";
import { project, task } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { toApiCall } from "./ops";
import { Store } from "./store";
import type { Task } from "./types";

const at = "2027-01-03T12:00:00.000Z";
const user = { id: "u1", name: "Ana", email: "ana@chiaro.app", reminder: "onTime" as const };
let store: Store;

async function open(tasks: Task[]) {
  store = await Store.open(nodeDb());
  await store.replaceWith({ user, projects: [project("p1"), project("p2")], tasks }, null, at);
}

async function board() {
  const tasks = (await store.tasks()).filter((t) => !t.deleted_at);
  const column = (status: string) =>
    tasks.filter((t) => t.status === status).map((t) => `${t.id}${t.position}`);
  return { todo: column("todo"), doing: column("doing"), done: column("done") };
}

beforeEach(() =>
  open([
    task({ id: "a", position: 0 }),
    task({ id: "b", position: 1 }),
    task({ id: "c", position: 2 }),
    task({ id: "d", status: "doing" }),
    task({ id: "z", project_id: "p2", position: 7 }),
  ]),
);

it("reorders both columns when a task moves, like the API", async () => {
  await store.write({ type: "task.move", id: "a", at, status: "doing", position: 0 });
  expect(await board()).toEqual({ todo: ["b0", "c1", "z7"], doing: ["a0", "d1"], done: [] });
});

it("moves inside a column and past its end", async () => {
  await store.write({ type: "task.move", id: "a", at, status: "todo", position: 99 });
  expect((await board()).todo).toEqual(["b0", "c1", "a2", "z7"]);
});

it("puts a task at the end when an edit changes its column", async () => {
  const changes = { status: "doing", title: "Novo", tags: ["x"], due_at: at } as const;
  await store.write({ type: "task.update", id: "b", at, changes: { ...changes, tags: ["x"] } });
  expect((await board()).doing).toEqual(["d0", "b1"]);
  expect((await store.tasks()).find((t) => t.id === "b")).toMatchObject(changes);
});

it("trashes, restores to the end and erases", async () => {
  await store.write({ type: "task.delete", id: "a", at });
  expect((await board()).todo).toEqual(["b1", "c2", "z7"]);
  await store.write({ type: "task.restore", id: "a", at });
  expect((await board()).todo).toEqual(["b1", "c2", "a3", "z7"]);
  await store.write({ type: "task.purge", id: "a", at });
  expect((await store.tasks()).map((t) => t.id)).not.toContain("a");
});

it("undoes everything when one change of the group fails", async () => {
  const broken = { type: "task.create", id: "n", at, project_id: "p1", fields: { title: null } };
  await expect(
    store.write({ type: "task.delete", id: "a", at }, broken as never),
  ).rejects.toThrow();
  expect((await board()).todo).toEqual(["a0", "b1", "c2", "z7"]);
  expect(await store.outbox()).toEqual([]);
});

it("asks the API to clear a due date and to restore a default colour", () => {
  expect(toApiCall({ type: "task.update", id: "a", at, changes: { due_at: null } }).body).toEqual({
    due_at: null,
    clear_due_at: true,
  });
  const changes = { color_todo: null };
  expect(toApiCall({ type: "project.update", id: "p1", at, changes }).body).toEqual(changes);
});
