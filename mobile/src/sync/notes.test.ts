import { beforeEach, expect, it, vi } from "vitest";
import { followingId, type Op } from "@/data/ops";
import { Store } from "@/data/store";
import type { Stroke } from "@web/features/notes/strokes";
import { FakeApi, task } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { ApiError } from "./api";
import { NOTES_UNAVAILABLE } from "./notes";
import { Syncer } from "./syncer";

const at = "2027-01-03T12:00:00.000Z";
const TASK = "00000000-0000-4000-8000-000000000001";
const NOTE = "00000000-0000-4000-8000-0000000000a1";
const onLost = vi.fn();
let api: FakeApi;
let store: Store;
let syncer: Syncer;

/** Told apart by its id. */
const line = (id: string): Stroke => ({ id, ink: 0, width: 2, points: [[1, 2, 0.5]] });
const save = (version: string, strokes: Stroke[], id = NOTE, task_id = TASK) =>
  store.notes.save({ id, task_id, version, strokes }, at);
const drawn = async (taskId = TASK, from = store) =>
  (await from.notes.of(taskId)).map(({ strokes }) => strokes?.map(({ id }) => id) ?? null);

async function open() {
  const opened = await Store.open(nodeDb());
  return { opened, sync: new Syncer(opened, api.send, { onLost }) };
}

beforeEach(async () => {
  onLost.mockReset();
  api = new FakeApi();
  api.tasks = [task({ id: TASK })];
  ({ opened: store, sync: syncer } = await open());
  await syncer.sync();
  api.received = [];
});

it("reaches another phone, and later changes too", async () => {
  await save("v1", [line("a")]);
  await syncer.sync();
  expect(await store.notes.unsent()).toEqual({ count: 0, error: null });
  const other = await open();
  await other.sync.sync();
  expect(await drawn(TASK, other.opened)).toEqual([["a"]]);

  await save("v2", [line("a"), line("b")]);
  await syncer.sync();
  await other.sync.sync();
  expect(await drawn(TASK, other.opened)).toEqual([["a", "b"]]);

  await save("v3", []);
  await syncer.sync();
  await other.sync.sync();
  expect(await drawn(TASK, other.opened)).toEqual([]);
  expect(api.notes).toEqual([]);
});

it("sends only the last version and never downloads its own", async () => {
  await save("v1", [line("a")]);
  await save("v2", [line("a"), line("b")]);
  await syncer.sync();
  await syncer.sync();
  expect(api.paths().filter((path) => path.includes("/notes/"))).toEqual([`PUT /notes/${NOTE}`]);
  expect(await drawn()).toEqual([["a", "b"]]);
});

it("keeps what is written while the note is on its way", async () => {
  await save("v1", [line("a")]);
  await syncer.sync();
  await save("v2", [line("a"), line("b")]);
  const send = api.send;
  api.send = async (request) => {
    const answer = await send(request);
    if (request.method === "PUT") {
      api.send = send;
      await save("v3", [line("a"), line("b"), line("c")]);
    }
    return answer as never;
  };
  syncer = new Syncer(store, (request) => api.send(request));
  await syncer.sync();
  expect(await store.notes.hasNew()).toBe(true);
  await syncer.sync();
  expect(await drawn()).toEqual([["a", "b", "c"]]);
  expect(api.notes?.[0]?.strokes).toHaveLength(3);
});

it("stays on the phone without internet and after opening again", async () => {
  const db = nodeDb();
  store = await Store.open(db);
  syncer = new Syncer(store, api.send);
  await syncer.sync();
  await save("v1", [line("a")]);
  api.failures = ["offline"];
  await syncer.sync();
  expect(syncer.state.problem).toBe("offline");
  store = await Store.open(db);
  expect(await drawn()).toEqual([["a"]]);
  expect((await store.notes.unsent()).count).toBe(1);
});

it("waits for an API that does not know the notes, without holding the tasks", async () => {
  api.notes = null;
  await save("v1", [line("a")]);
  await syncer.sync();
  expect(syncer.state.problem).toBeNull();
  expect(await store.notes.unsent()).toEqual({ count: 1, error: NOTES_UNAVAILABLE });
  expect(await store.notes.hasNew()).toBe(false);
  expect(await drawn()).toEqual([["a"]]);

  api.notes = [];
  await syncer.sync();
  expect(await store.notes.unsent()).toEqual({ count: 0, error: null });
  expect(api.notes).toHaveLength(1);
});

it("tells why the API refused it and tries again later", async () => {
  await save("v1", [line("a")]);
  api.failures = [null, new ApiError(409, "note_limit_reached")];
  await syncer.sync();
  expect(await store.notes.unsent()).toEqual({ count: 1, error: "note_limit_reached" });
  await syncer.sync();
  expect(api.notes).toHaveLength(1);
});

it("sends the note after the task it belongs to", async () => {
  const fields = { title: "Nova", description: "", status: "todo", due_at: null, tags: [], repeat: null, reminders: null } as const;
  await store.write({ type: "task.create", id: "new", at, project_id: "p1", fields: { ...fields, tags: [] } });
  await save("v1", [line("a")], NOTE, "new");
  await syncer.sync();
  expect(api.notes?.map((note) => note.task_id)).toEqual(["new"]);
  await store.discard("new"); // Nothing is queued any more, so nothing is lost.
  expect(await drawn("new")).toEqual([["a"]]);
});

it("goes away with the task, here and when the site deletes it", async () => {
  await save("v1", [line("a")]);
  await syncer.sync();
  await store.write({ type: "task.delete", id: TASK, at }, { type: "task.purge", id: TASK, at });
  expect(await drawn()).toEqual([]);
  await syncer.sync();
  expect(api.notes).toEqual([]);
  expect(onLost).not.toHaveBeenCalled();

  api.tasks = [task({ id: "other" })];
  await syncer.sync();
  await save("v1", [line("a")], NOTE, "other");
  api.tasks = [];
  await syncer.sync();
  expect(await drawn("other")).toEqual([]);
  expect(onLost).toHaveBeenCalledWith(1);
});

it("is lost together with a task that is discarded before it existed", async () => {
  api.maxTasks = 1;
  const fields = { title: "Nova", description: "", status: "todo" as const, due_at: null, tags: [], repeat: null, reminders: null };
  await store.write({ type: "task.create", id: "new", at, project_id: "p1", fields });
  await save("v1", [line("a")], NOTE, "new");
  await syncer.sync();
  // The task was refused, so the note waits with it through each download.
  expect(await drawn("new")).toEqual([["a"]]);
  await store.discard("new");
  expect((await store.notes.unsent()).count).toBe(0);
});

it("follows a repeating task, also when the sending comes later", async () => {
  const next = followingId(TASK);
  api.tasks = [task({ id: TASK, repeat: "daily", due_at: at })];
  await syncer.sync();
  await save("v1", [line("a")]);
  const done: Op = { type: "task.move", id: TASK, at, status: "done", position: 0, next_due_at: at };
  await store.write(done);
  expect(await drawn(next)).toEqual([["a"]]);
  await store.replaceWith({ user: { id: "u1", name: "", email: "", reminders: [0] }, projects: api.projects, tasks: api.tasks, notes: [] }, null, at);
  expect(await drawn(TASK)).toEqual([["a"]]);
  expect(await drawn(next)).toEqual([["a"]]);
  api.tasks.push(task({ id: next }));
  await syncer.sync();
  expect(api.notes?.map(({ id, task_id }) => [id, task_id])).toEqual([
    [NOTE, TASK],
    [followingId(NOTE), next],
  ]);
});
