import { afterEach, expect, it, vi } from "vitest";
import { exportData } from "../api";

const stroke = { id: "s", ink: 0, width: 2, points: [[1, 2, 0.5]] };
const head = (id: string) => ({ id, task_id: "t", version: "v", created_at: "2027-01-01T00:00:00Z" });

afterEach(() => vi.unstubAllGlobals());

it("asks for the notes without strokes and fetches each one, to keep the file complete", async () => {
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const path = url.replace(/^.*?(\/auth|\/notes)/, "$1");
      asked.push(path);
      const body = path.startsWith("/auth/me/export")
        ? { profile: { name: "Ana" }, notes: [head("n1"), head("n2")], tasks: [] }
        : { ...head(path.split("/").pop() ?? ""), strokes: [stroke] };
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );

  const data = await exportData();

  expect(asked).toEqual(["/auth/me/export?notes=heads", "/notes/n1", "/notes/n2"]);
  expect(data).toEqual({
    profile: { name: "Ana" },
    notes: [
      { ...head("n1"), strokes: [stroke] },
      { ...head("n2"), strokes: [stroke] },
    ],
    tasks: [],
  });
  // The same order of keys as the full file from the API.
  expect(Object.keys(data as object)).toEqual(["profile", "notes", "tasks"]);
});
