import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Op } from "@/data/ops";
import { Store } from "@/data/store";
import type { TaskFields, TaskStatus } from "@/data/types";
import { FakeApi, project, task } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { ApiError } from "./api";
import { Syncer } from "./syncer";

const at = "2027-01-03T12:00:00.000Z";
const onLost = vi.fn();
let api: FakeApi;
let store: Store;
let syncer: Syncer;

beforeEach(async () => {
  onLost.mockReset();
  api = new FakeApi();
  store = await Store.open(nodeDb());
  syncer = new Syncer(store, api.send, { onLost });
  await syncer.sync();
  api.received = [];
});

function create(id: string, fields: Partial<TaskFields> = {}, project_id = "p1"): Op {
  const base = { title: id, description: "", status: "todo", due_at: null, tags: [], repeat: null, reminder: null } as const;
  return { type: "task.create", id, at, project_id, fields: { ...base, tags: [], ...fields } };
}

const move = (id: string, status: TaskStatus, position: number): Op => ({
  type: "task.move",
  id,
  at,
  status,
  position,
});

async function titles(status: TaskStatus) {
  const tasks = await store.tasks();
  return tasks.filter((t) => t.status === status && !t.deleted_at).map((t) => t.title);
}

describe("offline", () => {
  it("shows changes at once and sends them in order later", async () => {
    api.failures = ["offline"];
    await store.write(create("a"));
    await store.write(create("b"), move("a", "doing", 0));
    await syncer.sync();
    expect(syncer.state).toEqual({ running: false, problem: "offline" });
    expect(await titles("todo")).toEqual(["b"]);
    expect(await titles("doing")).toEqual(["a"]);
    expect(api.tasks).toEqual([]);

    await syncer.sync();
    expect(syncer.state.problem).toBeNull();
    expect(api.paths()).toEqual(["POST /tasks", "POST /tasks", "POST /tasks/a/move", "GET /sync"]);
    expect(await store.outbox()).toEqual([]);
    expect(await titles("doing")).toEqual(["a"]);
  });

  it("does not duplicate when the answer is lost", async () => {
    await store.write(create("a"));
    api.failures = ["lost answer"];
    await syncer.sync();
    expect(await store.outbox()).toHaveLength(1);
    await syncer.sync();
    expect(api.titles("todo")).toEqual(["a"]);
    expect(await titles("todo")).toEqual(["a"]);
  });

  it("treats a repeated delete as done", async () => {
    api.tasks = [task({ id: "a" })];
    await syncer.sync();
    await store.write({ type: "task.delete", id: "a", at });
    api.failures = ["lost answer"];
    await syncer.sync();
    await syncer.sync();
    expect(await store.outbox()).toEqual([]);
    expect(onLost).not.toHaveBeenCalled();
    expect((await store.tasks())[0]?.deleted_at).toBeTruthy();
  });

  it.each([new ApiError(503, "unknown_error"), new ApiError(404, "unknown_error")])(
    "keeps the queue when the server is unwell ($status)",
    async (failure) => {
      await store.write(create("a"));
      api.failures = [failure];
      await syncer.sync();
      expect(syncer.state.problem).toBe("server");
      expect((await store.outbox())[0]?.error).toBeNull();
    },
  );

  it("tells when a task was finished, for the performance screen", async () => {
    await store.write(create("a"), move("a", "done", 0));
    await syncer.sync();
    expect(api.received[1]?.body).toEqual({ status: "done", position: 0, completed_at: at });
  });
});

describe("changes made on the site meanwhile", () => {
  it("keeps both when they touch different fields", async () => {
    api.tasks = [task({ id: "a" })];
    await syncer.sync();
    await store.write({ type: "task.update", id: "a", at, changes: { title: "Do celular" } });
    api.tasks[0]!.description = "Do site";
    await syncer.sync();
    expect((await store.tasks())[0]).toMatchObject({ title: "Do celular", description: "Do site" });
  });

  it("does not lose a change made during the download", async () => {
    await store.write(create("a"));
    // The first request sends "a"; the second is the download, already without "b".
    let calls = 0;
    const inner = api.send;
    const racing = new Syncer(store, async (request) => {
      const answer = await inner<never>(request);
      if (++calls === 2) await store.write(create("b"));
      return answer;
    });
    await racing.sync();
    expect(await titles("todo")).toEqual(["a", "b"]);
    await racing.sync();
    expect(api.titles("todo")).toEqual(["a", "b"]);
  });

  it("lets the deletion win and says so", async () => {
    api.tasks = [task({ id: "a" }), task({ id: "b", position: 1 })];
    await syncer.sync();
    await store.write(
      { type: "task.update", id: "a", at, changes: { title: "Tarde demais" } },
      move("a", "doing", 0),
      move("b", "doing", 0),
    );
    api.tasks[0]!.deleted_at = at;
    await syncer.sync();
    expect(onLost).toHaveBeenCalledExactlyOnceWith(1);
    expect(await titles("doing")).toEqual(["b"]);
    expect(await store.outbox()).toEqual([]);
  });

  it("keeps new tasks whose project was deleted, until they get another", async () => {
    api.projects.push(project("p2", "Casa"));
    await syncer.sync();
    await store.write(
      { type: "project.update", id: "p2", at, changes: { name: "Lar" } },
      create("a", {}, "p2"),
      move("a", "doing", 0),
    );
    api.projects.pop();
    await syncer.sync();
    const waiting = await store.outbox();
    expect(waiting.map((item) => [item.title, item.error])).toEqual([
      ["a", "project_not_found"],
      ["a", null],
    ]);

    await store.reassign("a", "p1");
    await syncer.sync();
    expect(api.titles("doing")).toEqual(["a"]);
    expect(await store.outbox()).toEqual([]);
  });
});

describe("refused changes", () => {
  it("holds what depends on them and lets the rest through", async () => {
    api.tasks = [task({ id: "x" })];
    api.maxTasks = 1;
    await syncer.sync();
    await store.write(create("a"), move("a", "doing", 0), move("x", "done", 0));
    await syncer.sync();
    expect(api.titles("done")).toEqual(["x"]);
    expect((await store.outbox()).map((item) => item.error)).toEqual(["task_limit_reached", null]);
    expect(await titles("doing")).toEqual(["a"]); // Still on the phone.

    api.maxTasks = 2;
    await store.retry((await store.outbox())[0]!.seq);
    await syncer.sync();
    expect(api.titles("doing")).toEqual(["a"]);
  });

  it("goes back to the server's copy when discarded", async () => {
    api.tasks = [task({ id: "x", title: "Original" })];
    await syncer.sync();
    await store.write({ type: "task.update", id: "x", at, changes: { title: "Recusado" } });
    api.failures = [new ApiError(422, "invalid_title")];
    await syncer.sync();
    expect(await titles("todo")).toEqual(["Recusado"]);
    await store.discard("x");
    await syncer.sync();
    expect(await titles("todo")).toEqual(["Original"]);
  });

  it("discards a project together with the tasks created in it", async () => {
    await store.write({ type: "project.create", id: "p9", at, name: "Novo" }, create("a", {}, "p9"));
    await store.discard("p9");
    expect(await store.outbox()).toEqual([]);
    expect(await store.tasks()).toEqual([]);
    expect((await store.projects()).map((p) => p.id)).toEqual(["p1"]);
  });
});

it("counts a focus finished offline once, at the hour it ended", async () => {
  api.failures = ["offline", "lost answer"];
  await store.write({ type: "focus.record", id: "f1", at, project_id: "p1", seconds: 1500 });
  await syncer.sync();
  await syncer.sync();
  await syncer.sync();
  expect([...api.focus]).toEqual([["f1", { project_id: "p1", seconds: 1500, ended_at: at }]]);
  expect(await store.outbox()).toEqual([]);
});

it("takes the reminders of the account, and sends the ones chosen here", async () => {
  api.reminder = "oneDay";
  api.tasks = [task({ id: "a", reminder: "off" }), task({ id: "b" })];
  await syncer.sync();
  expect(await store.usualReminder()).toBe("oneDay");
  expect((await store.tasks()).map(({ reminder }) => reminder)).toEqual(["off", null]);

  await store.write(
    { type: "user.update", id: "me", at, reminder: "tenMinutes" },
    { type: "task.update", id: "b", at, changes: { reminder: "oneHour" } },
  );
  expect(await store.usualReminder()).toBe("tenMinutes");
  api.failures = ["offline"];
  await syncer.sync();
  await syncer.sync();
  expect(api.reminder).toBe("tenMinutes");
  expect(api.tasks[1]?.reminder).toBe("oneHour");
  expect(await store.usualReminder()).toBe("tenMinutes");
});

it("skips the download when nothing changed", async () => {
  const before = store.revision;
  await syncer.sync();
  expect(api.received[0]?.headers?.["If-None-Match"]).toBeTruthy();
  expect(store.revision).toBe(before + 1); // Only the time of the last sync.
});

it("runs once more when asked during a run", async () => {
  api.during = async () => {
    await store.write(create("a"));
    void syncer.sync();
  };
  await syncer.sync();
  expect(api.titles("todo")).toEqual(["a"]);
});

it("writes nothing after being stopped", async () => {
  api.tasks = [task({ id: "a" })];
  let stopped: Promise<void> | undefined;
  api.during = async () => {
    stopped = syncer.stop();
  };
  await syncer.sync();
  await stopped;
  expect(await store.tasks()).toEqual([]);
});
