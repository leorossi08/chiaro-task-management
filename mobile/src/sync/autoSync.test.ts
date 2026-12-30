import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Store } from "@/data/store";
import { FakeApi } from "@/test/fakeApi";
import { nodeDb } from "@/test/nodeDb";
import { startAutoSync } from "./autoSync";
import { Syncer } from "./syncer";

let api: FakeApi;
let store: Store;
let wake: () => void;
let stop: () => void;

const downloads = () => api.paths().filter((path) => path === "GET /sync").length;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(async () => {
  vi.useFakeTimers();
  api = new FakeApi();
  store = await Store.open(nodeDb());
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

async function start() {
  stop = startAutoSync(store, new Syncer(store, api.send), (listener) => {
    wake = listener;
    return () => (wake = () => undefined);
  });
  await wait(0);
}

const create = () =>
  store.write({ type: "project.create", id: "p2", at: "2027-01-01T00:00:00Z", name: "Casa" });

it("syncs on opening, on waking and shortly after a change, and then rests", async () => {
  await start();
  expect(downloads()).toBe(1);
  wake();
  await wait(0);
  expect(downloads()).toBe(2);
  await create();
  await wait(1_000);
  expect(api.projects).toHaveLength(1);
  await wait(1_000);
  expect(api.projects).toHaveLength(2);
  expect(downloads()).toBe(3);
  await wait(60 * 60_000);
  expect(downloads()).toBe(3);
});

it("does not sync for what never leaves the phone", async () => {
  await start();
  await store.setMeta("pomodoro", "{}");
  await store.snooze("a", "2027-01-01T00:00:00Z", "2027-01-01T01:00:00Z");
  await wait(60_000);
  expect(downloads()).toBe(1);
});

it("waits longer after each failure and recovers alone", async () => {
  api.failures = ["offline", "offline", "offline"];
  await start();
  await wait(5_000); // Second failure.
  await wait(10_000); // Third.
  expect(downloads()).toBe(0);
  await wait(19_000);
  expect(downloads()).toBe(0);
  await wait(1_000);
  expect(downloads()).toBe(1);
});

it("does nothing after being stopped", async () => {
  api.failures = ["offline"];
  await start();
  stop();
  await wait(60 * 60_000);
  expect(downloads()).toBe(0);
});
