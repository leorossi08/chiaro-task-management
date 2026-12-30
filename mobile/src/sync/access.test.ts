import { beforeEach, describe, expect, it, vi } from "vitest";
import { Access, type Credentials } from "./access";
import { ApiError, type ApiRequest, type Send } from "./api";

const user = { id: "u1", name: "Ana", email: "ana@chiaro.app" };
const onRefused = vi.fn();
let saved: Credentials;
let valid: string;
let renewals: string[];
let renewFailure: ApiError | null;
let access: Access;

const send: Send = async <T>({ path, body, headers }: ApiRequest) => {
  await Promise.resolve();
  let data: unknown = "ok";
  if (path.endsWith("/renew")) {
    renewals.push((body as { key: string }).key);
    if (renewFailure) throw renewFailure;
    valid = `access${renewals.length}`;
    data = { user, access_token: valid, key: `key${renewals.length}` };
  } else if (headers?.Authorization !== `Bearer ${valid}`) {
    throw new ApiError(401, "session_invalid");
  } else {
    // The API forgets the previous key at the first use, so the new one must be safe by now.
    expect(saved.access).toBe(valid);
  }
  return { status: 200, etag: null, data: data as T };
};

beforeEach(() => {
  onRefused.mockReset();
  saved = { user, access: "access0", key: "key0" };
  valid = "access0";
  renewals = [];
  renewFailure = null;
  const vault = {
    read: async () => saved,
    write: async (next: Credentials) => void (saved = next),
    clear: async () => undefined,
  };
  access = new Access(send, vault, saved, onRefused);
});

describe("access", () => {
  it("renews alone when the access expires, once for simultaneous requests", async () => {
    valid = "expired on the server";
    const answers = await Promise.all([1, 2, 3].map(() => access.authed({ path: "/sync" })));
    expect(answers.map((a) => a.data)).toEqual(["ok", "ok", "ok"]);
    expect(renewals).toEqual(["key0"]);
    valid = "expired again";
    await access.authed({ path: "/sync" });
    expect(renewals).toEqual(["key0", "key1"]);
  });

  it("keeps the key when there is no internet", async () => {
    valid = "expired";
    renewFailure = new ApiError(0, "network_error");
    await expect(access.authed({ path: "/sync" })).rejects.toMatchObject({ status: 0 });
    expect(saved.key).toBe("key0");
    expect(onRefused).not.toHaveBeenCalled();
    renewFailure = null;
    await access.authed({ path: "/sync" });
  });

  it("asks for a new sign-in only when the key is refused", async () => {
    valid = "expired";
    renewFailure = new ApiError(401, "device_key_invalid");
    await expect(access.authed({ path: "/sync" })).rejects.toMatchObject({ status: 401 });
    expect(onRefused).toHaveBeenCalledOnce();
    expect(saved).toMatchObject({ user, access: null, key: null });
    expect(saved.refusedAt).toBeTruthy();
    await expect(access.authed({ path: "/sync" })).rejects.toMatchObject({ status: 401 });
    expect(renewals).toHaveLength(1);
  });
});
