import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendFocus, type FinishedFocus } from "../focusQueue";

const focus = (id: string): FinishedFocus => ({
  id,
  project_id: null,
  seconds: 1500,
  ended_at: "2026-12-28T12:00:00.000Z",
});
const answer = (status: number) =>
  new Response(status === 204 ? null : JSON.stringify({ error: "x", detail: "x" }), { status });
const sentIds = () =>
  vi.mocked(fetch).mock.calls.map(([url]) => String(url).split("/").at(-1));

describe("finished focus queue", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps a focus finished offline and sends it later, only for its account", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("offline"));
    expect(await sendFocus("ana", focus("a"))).toBe(false);

    vi.mocked(fetch).mockClear();
    expect(await sendFocus("bia")).toBe(false);
    expect(fetch).not.toHaveBeenCalled();

    vi.mocked(fetch).mockImplementation(async () => answer(204));
    expect(await sendFocus("ana", focus("b"))).toBe(true);
    expect(sentIds()).toEqual(["a", "b"]);
    expect(await sendFocus("ana")).toBe(false);
  });

  it("drops what the server refuses but keeps what an outage interrupts", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(answer(422));
    await sendFocus("ana", focus("old"));
    vi.mocked(fetch).mockResolvedValueOnce(answer(500));
    await sendFocus("ana", focus("new"));

    vi.mocked(fetch).mockClear();
    vi.mocked(fetch).mockResolvedValueOnce(answer(204));
    expect(await sendFocus("ana")).toBe(true);
    expect(sentIds()).toEqual(["new"]);
  });
});
