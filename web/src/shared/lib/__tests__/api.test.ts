import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest, setSessionExpiredHandler } from "../api";

function jsonResponse(body: unknown, status: number, headers?: Record<string, string>) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });
}

describe("apiRequest", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
    setSessionExpiredHandler(null);
  });

  afterEach(() => {
    setSessionExpiredHandler(null);
    vi.unstubAllGlobals();
  });

  it("notifies the session-expired handler on 401 session_invalid and auth_required", async () => {
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    fetchSpy.mockResolvedValueOnce(
      jsonResponse(
        { error: "session_invalid", detail: "Session expired" },
        401,
        { "X-Request-ID": "req-1" },
      ),
    );
    await expect(apiRequest("/tasks")).rejects.toMatchObject({
      status: 401,
      code: "session_invalid",
      requestId: "req-1",
    });
    expect(onExpired).toHaveBeenCalledTimes(1);

    fetchSpy.mockResolvedValueOnce(jsonResponse({ error: "auth_required", detail: "Required" }, 401));
    await expect(apiRequest("/projects")).rejects.toBeInstanceOf(ApiError);
    expect(onExpired).toHaveBeenCalledTimes(2);
  });

  it("does not trigger session-expired on /auth/me or non-session 401 errors", async () => {
    const onExpired = vi.fn();
    setSessionExpiredHandler(onExpired);

    fetchSpy.mockResolvedValueOnce(jsonResponse({ error: "auth_required", detail: "Auth" }, 401));
    await expect(apiRequest("/auth/me")).rejects.toBeInstanceOf(ApiError);

    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ error: "mfa_required", detail: "Code required", challenge: "chal-1" }, 401),
    );
    await expect(apiRequest("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 401,
      code: "mfa_required",
      challenge: "chal-1",
    });

    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ error: "invalid_credentials", detail: "Bad password" }, 401),
    );
    await expect(apiRequest("/auth/login", { method: "POST", body: {} })).rejects.toBeInstanceOf(
      ApiError,
    );

    expect(onExpired).not.toHaveBeenCalled();
  });

  it("parses FastAPI validation detail arrays and handles 204 responses", async () => {
    fetchSpy.mockResolvedValueOnce(
      jsonResponse({ error: "validation_error", detail: [{ msg: "Field required" }] }, 422),
    );
    await expect(apiRequest("/tasks", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 422,
      code: "validation_error",
      message: "Field required",
    });

    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiRequest("/tasks/t1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
