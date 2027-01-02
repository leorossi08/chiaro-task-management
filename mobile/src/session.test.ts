import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "./data/db";
import type { Op } from "./data/ops";
import { Session } from "./session";
import type { Credentials } from "./sync/access";
import { ApiError, type Send } from "./sync/api";
import { FakeApi } from "./test/fakeApi";
import { nodeDb } from "./test/nodeDb";

let api: FakeApi;
let saved: Credentials | null;
let databases: Map<string, Db>;
let accessValid: boolean;
let secondStep: boolean;
let revoked: number;
let online: boolean;
let session: Session;

let requests: { path: string; body: unknown }[];

const send: Send = async (request) => {
  requests.push({ path: request.path, body: request.body });
  if (request.path === "/auth/register") return { status: 202, etag: null, data: null as never };
  if (request.path === "/auth/device-sessions" && secondStep) {
    throw new ApiError(401, "mfa_required", "desafio");
  }
  if (request.path === "/auth/device-sessions/verify") {
    const { challenge, code } = request.body as Record<string, string>;
    if (challenge !== "desafio" || code !== "123456") throw new ApiError(422, "mfa_code_invalid");
    accessValid = true;
    const user = { id: "u1", name: "Ana", email: "ana@chiaro.app" };
    return { status: 201, etag: null, data: { user, access_token: "a", key: "k" } as never };
  }
  if (request.path === "/auth/device-sessions" && request.method === "POST") {
    accessValid = true;
    const { email } = request.body as { email: string };
    const user = { id: email === "ana@chiaro.app" ? "u1" : "u2", name: "Ana", email };
    return { status: 201, etag: null, data: { user, access_token: "a", key: "k" } as never };
  }
  if (!accessValid) throw new ApiError(401, "device_key_invalid");
  if (request.method === "DELETE" && request.path === "/auth/device-sessions") {
    revoked += 1;
    return { status: 204, etag: null, data: undefined as never };
  }
  if (request.method === "DELETE" && request.path === "/auth/me") {
    const { password } = request.body as { password: string };
    if (!online) throw new ApiError(0, "network_error");
    if (password !== "segredo") throw new ApiError(422, "wrong_password");
    accessValid = false;
    return { status: 204, etag: null, data: undefined as never };
  }
  return api.send(request);
};

function open() {
  session = new Session({
    send,
    vault: {
      read: async () => saved,
      write: async (next) => void (saved = next),
      clear: async () => void (saved = null),
    },
    async openDatabase(userId) {
      const db = databases.get(userId) ?? nodeDb();
      databases.set(userId, db);
      return { ...db, closeAsync: async () => undefined };
    },
    deleteDatabase: async (userId) => void databases.delete(userId),
    onWake: () => () => undefined,
  });
  return session.boot();
}

beforeEach(() => {
  requests = [];
  api = new FakeApi();
  saved = null;
  databases = new Map();
  accessValid = true;
  secondStep = false;
  revoked = 0;
  online = true;
});

afterEach(() => session.logout());

const change: Op = { type: "project.create", id: "p2", at: "2027-01-01T00:00:00Z", name: "Casa" };
const account = () => {
  if (!session.state.account) throw new Error("signed out");
  return session.state.account;
};

async function loseAccess() {
  accessValid = false;
  await account().syncer.sync();
}

it("opens signed out, signs in and stays signed in", async () => {
  await open();
  expect(session.state.phase).toBe("signedOut");
  await session.login(" ana@chiaro.app ", "segredo");
  expect(session.state).toMatchObject({ phase: "ready", account: { needsLogin: false } });
  await open();
  expect(session.state.phase).toBe("ready");
  expect(JSON.stringify(saved)).not.toContain("segredo");
});

it("signing up only asks for the link, and stays signed out until the person signs in", async () => {
  await open();
  await session.register(" ana@chiaro.app ", "it-IT");
  expect(requests).toEqual([
    { path: "/auth/register", body: { email: "ana@chiaro.app", language: "it-IT" } },
  ]);
  expect(session.state.phase).toBe("signedOut");
});

it("keeps unsent changes when the access ends and sends them after a new sign-in", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await account().syncer.sync();
  await account().store.write(change);
  await loseAccess();
  expect(account().needsLogin).toBe(true);
  await open(); // The same after closing the app.
  expect(account().needsLogin).toBe(true);

  await session.login("ana@chiaro.app", "segredo");
  await account().syncer.sync();
  expect(account().needsLogin).toBe(false);
  expect(api.projects.map((project) => project.name)).toContain("Casa");
});

it("never shows one person's tasks to another", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await account().store.write(change);
  await loseAccess();
  await session.login("bia@chiaro.app", "segredo");
  expect([...databases.keys()]).toEqual(["u2"]);
  expect(await account().store.outbox()).toEqual([]);
});

it("erases the copy after 30 days without access", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await loseAccess();
  saved = { ...saved!, refusedAt: new Date(Date.now() - 31 * 86_400_000).toISOString() };
  await open();
  expect(session.state.phase).toBe("signedOut");
  expect(databases.size).toBe(0);
  expect(saved).toBeNull();
});

it("erases everything on leaving, even without internet", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await session.logout();
  expect(revoked).toBe(1);
  await session.login("ana@chiaro.app", "segredo");
  accessValid = false;
  await session.logout();
  expect(session.state.phase).toBe("signedOut");
  expect(databases.size).toBe(0);
  expect(saved).toBeNull();
});

it("deletes the account and erases the phone only after the server confirms", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await account().store.write(change);

  await expect(session.deleteAccount("errada")).rejects.toMatchObject({ code: "wrong_password" });
  online = false;
  await expect(session.deleteAccount("segredo")).rejects.toMatchObject({ code: "network_error" });
  expect(session.state).toMatchObject({ phase: "ready", account: { needsLogin: false } });
  expect((await account().store.projects()).map(({ name }) => name)).toContain("Casa");

  online = true;
  await session.deleteAccount("segredo");
  expect(session.state.phase).toBe("signedOut");
  expect(databases.size).toBe(0);
  expect(saved).toBeNull();
});

it("opens nothing before the code, and keeps unsent changes when signing in again", async () => {
  await open();
  await session.login("ana@chiaro.app", "segredo");
  await account().store.write(change);
  await loseAccess(); // As when two-step verification is turned on elsewhere.

  secondStep = true;
  const missing = { code: "mfa_required", challenge: "desafio" };
  await expect(session.login("ana@chiaro.app", "segredo")).rejects.toMatchObject(missing);
  await expect(session.verifyLogin("desafio", "000000")).rejects.toMatchObject({
    code: "mfa_code_invalid",
  });
  expect(account().needsLogin).toBe(true);

  await session.verifyLogin("desafio", "123456");
  secondStep = false;
  await account().syncer.sync();
  expect(account().needsLogin).toBe(false);
  expect(api.projects.map((project) => project.name)).toContain("Casa");
});
