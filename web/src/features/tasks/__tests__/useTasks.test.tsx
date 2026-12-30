import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "../../../shared/i18n";
import * as api from "../api";
import type { Task, TaskFilters, TaskStatus } from "../types";
import { useTasks } from "../useTasks";

vi.mock("../api");

const board: TaskFilters = { search: "", tag: "", overdue: false, sort: "position", view: "board" };

/** What the API has saved. */
let saved: TaskStatus;
let finishMove: () => void;

const task = (status: TaskStatus) =>
  ({ id: "t1", project_id: "p1", title: "README", status, position: 0, tags: [] }) as unknown as Task;

beforeEach(() => {
  saved = "doing";
  vi.mocked(api.listTags).mockResolvedValue({ tags: [] });
  vi.mocked(api.listTasks).mockImplementation(async ({ status } = {}) => {
    const items = status === saved ? [task(saved)] : [];
    return { items, total: items.length, page: 1, page_size: 20, has_more: false };
  });
  vi.mocked(api.moveTask).mockImplementation(
    () =>
      new Promise((resolve) => {
        finishMove = () => {
          saved = "done";
          resolve(task("done"));
        };
      }),
  );
});

async function openBoard() {
  const hook = renderHook(({ filters }) => useTasks(filters, "p1"), {
    initialProps: { filters: board },
  });
  await waitFor(() => expect(hook.result.current.columns.doing.items).toHaveLength(1));
  return hook;
}

const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe("useTasks", () => {
  it("shows a moved task only in its new column when a search begins before it is saved", async () => {
    const { result, rerender } = await openBoard();
    act(() => void result.current.moveTaskOptimistic("t1", "done", 0));
    rerender({ filters: { ...board, search: "READ" } });
    await pause();
    await act(async () => finishMove());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.columns.doing.items).toHaveLength(0);
    expect(result.current.columns.done.items).toHaveLength(1);
  });

  it("does not undo a move made while the list was being read", async () => {
    const { result } = await openBoard();
    act(() => {
      result.current.refreshQuietly();
      void result.current.moveTaskOptimistic("t1", "done", 0);
    });
    await pause();
    expect(result.current.columns.doing.items).toHaveLength(0);
    await act(async () => finishMove());
    await pause();
    expect(result.current.columns.done.items).toHaveLength(1);
  });
});
