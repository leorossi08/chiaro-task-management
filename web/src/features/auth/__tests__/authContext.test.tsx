import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../../../shared/lib/api";
import * as authApi from "../api";
import type { User } from "../api";
import { AuthProvider, useAuth } from "../AuthContext";

vi.mock("../api");

const sampleUser: User = {
  id: "u1",
  name: "Leo",
  email: "leo@example.com",
  reminders: [10],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe("AuthContext session expiry", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("clears user and flags sessionExpired on 401 session_invalid, then clears flag on login", async () => {
    vi.mocked(authApi.getMe).mockResolvedValueOnce(sampleUser);
    vi.mocked(authApi.login).mockResolvedValueOnce(sampleUser);

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toEqual(sampleUser);
    expect(result.current.sessionExpired).toBe(false);

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "session_invalid", detail: "Expired" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await act(async () => {
      await apiRequest("/tasks").catch(() => undefined);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.sessionExpired).toBe(true);

    await act(async () => {
      await result.current.login("leo@example.com", "secret123");
    });

    expect(result.current.user).toEqual(sampleUser);
    expect(result.current.sessionExpired).toBe(false);
  });
});
