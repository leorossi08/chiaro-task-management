import { beforeEach, expect, it } from "vitest";
import type { Op } from "@/data/ops";
import { Store } from "@/data/store";
import { ApiError, type Send } from "@/sync/api";
import { Syncer } from "@/sync/syncer";
import { FakeApi } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { exportData } from "./exportData";

const change: Op = { type: "project.create", id: "p2", at: "2027-01-01T00:00:00Z", name: "Casa" };

let api: FakeApi;
let store: Store;
let syncer: Syncer;

const head = { id: "n1", task_id: "t1", version: "v1", created_at: "2027-01-01T00:00:00Z" };
const strokes = [{ id: "s", ink: 0, width: 2, points: [[1, 2, 0.5]] }];

const send: Send = async (request) => {
  if (request.path === "/auth/me/export?notes=heads") {
    return { status: 200, etag: null, data: { projects: api.projects, notes: [head] } as never };
  }
  if (request.path === `/notes/${head.id}`) {
    return { status: 200, etag: null, data: { ...head, strokes } as never };
  }
  return api.send(request);
};

beforeEach(async () => {
  api = new FakeApi();
  store = await Store.open(nodeDb());
  syncer = new Syncer(store, send);
});

it("sends what is waiting before making the file", async () => {
  await store.write(change);
  const { text, leftOut } = await exportData({ store, syncer, send });
  expect(text).toContain("Casa");
  expect(leftOut).toBe(0);
});

it("does not make an outdated file when the changes cannot leave", async () => {
  await store.write(change);
  api.failures = ["offline"];
  await expect(exportData({ store, syncer, send })).rejects.toMatchObject({ code: "network_error" });
});

it("tells how many changes the server did not accept", async () => {
  await store.write(change);
  api.failures = [new ApiError(409, "project_limit_reached")];
  expect((await exportData({ store, syncer, send })).leftOut).toBe(1);
});

it("fetches each note with its strokes, so the file stays complete", async () => {
  const { text } = await exportData({ store, syncer, send });
  expect(JSON.parse(text).notes).toEqual([{ ...head, strokes }]);
});
