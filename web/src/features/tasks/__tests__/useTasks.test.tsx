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

  it("does not refetch board tasks when switching across non-board views and syncs on return if dirty", async () => {
    const { result, rerender } = await openBoard();
    vi.mocked(api.listTasks).mockClear();
    vi.mocked(api.listTags).mockClear();

    for (const view of ["today", "week", "calendar", "stats", "pomodoro", "profile"] as const) {
      rerender({ filters: { ...board, view } });
    }
    await pause();
    expect(api.listTasks).not.toHaveBeenCalled();
    expect(api.listTags).not.toHaveBeenCalled();

    // Returning to board without changes avoids redundant fetches.
    rerender({ filters: board });
    await pause();
    expect(api.listTasks).not.toHaveBeenCalled();

    // External changes while away from board defer the quiet refresh until returning.
    rerender({ filters: { ...board, view: "calendar" } });
    act(() => result.current.refreshQuietly());
    await pause();
    expect(api.listTasks).not.toHaveBeenCalled();

    rerender({ filters: board });
    await waitFor(() => expect(api.listTasks).toHaveBeenCalledTimes(3));
    expect(api.listTags).toHaveBeenCalledTimes(1);
  });

  it("reconciles with the server instead of restoring a stale snapshot when concurrent optimistic writes collide", async () => {
    const taskA = {
      id: "t1",
      project_id: "p1",
      title: "Card A",
      status: "doing",
      position: 0,
      tags: [],
    } as unknown as Task;
    const taskB = {
      id: "t2",
      project_id: "p1",
      title: "Card B",
      status: "doing",
      position: 1,
      tags: [],
    } as unknown as Task;

    let serverDoing = [taskA, taskB];
    vi.mocked(api.listTasks).mockImplementation(async ({ status } = {}) => {
      const items = status === "doing" ? serverDoing : [];
      return { items, total: items.length, page: 1, page_size: 20, has_more: false };
    });

    let rejectMove!: (err: Error) => void;
    let resolveDelete!: () => void;
    vi.mocked(api.moveTask).mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectMove = reject;
        }),
    );
    vi.mocked(api.deleteTask).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = () => {
            serverDoing = [taskA];
            resolve(taskB);
          };
        }),
    );

    const { result } = renderHook(({ filters }) => useTasks(filters, "p1"), {
      initialProps: { filters: board },
    });
    await waitFor(() => expect(result.current.columns.doing.items).toHaveLength(2));

    // Fire two optimistic mutations in parallel: move A (will fail) and delete B (will succeed).
    act(() => {
      void result.current.moveTaskOptimistic("t1", "done", 0);
      void result.current.deleteTaskOptimistic(taskB);
    });
    expect(result.current.columns.doing.items).toHaveLength(0);
    expect(result.current.columns.done.items.map((item) => item.id)).toEqual(["t1"]);

    // Move A fails first, then delete B succeeds. Reconciling via readSettled must keep B deleted.
    await act(async () => {
      rejectMove(new Error("boom"));
      await Promise.resolve();
      resolveDelete();
    });

    await waitFor(() =>
      expect(result.current.columns.doing.items.map((item) => item.id)).toEqual(["t1"]),
    );
    expect(result.current.columns.done.items).toHaveLength(0);
  });

  it("loads the next page in loadMoreColumn and clears loadingMore on failure", async () => {
    const t1 = { ...task("doing"), id: "t1", title: "Page 1" };
    const t2 = { ...task("doing"), id: "t2", title: "Page 2", position: 1 };
    vi.mocked(api.listTasks).mockImplementation(async ({ status, page } = {}) => {
      if (status !== "doing") {
        return { items: [], total: 0, page: 1, page_size: 20, has_more: false };
      }
      if (page === 1) {
        return { items: [t1], total: 3, page: 1, page_size: 20, has_more: true };
      }
      if (page === 2) {
        return { items: [t2], total: 3, page: 2, page_size: 20, has_more: true };
      }
      throw new Error("network");
    });

    const { result } = await openBoard();
    expect(result.current.columns.doing.hasMore).toBe(true);

    await act(async () => {
      await result.current.loadMoreColumn("doing");
    });
    expect(result.current.columns.doing.items.map((item) => item.id)).toEqual(["t1", "t2"]);
    expect(result.current.columns.doing.page).toBe(2);

    await act(async () => {
      await result.current.loadMoreColumn("doing");
    });
    expect(result.current.columns.doing.loadingMore).toBe(false);
    expect(result.current.toast?.tone).toBe("error");
  });

  it("removes a task optimistically on delete and restores it via the undo toast action", async () => {
    const current = task("doing");
    vi.mocked(api.deleteTask).mockResolvedValueOnce(current);
    vi.mocked(api.restoreTask).mockResolvedValueOnce(current);

    const { result } = await openBoard();
    await act(async () => {
      await result.current.deleteTaskOptimistic(current);
    });

    expect(result.current.columns.doing.items).toHaveLength(0);
    expect(result.current.toast?.onAction).toBeTypeOf("function");

    await act(async () => {
      result.current.toast?.onAction?.();
    });
    expect(api.restoreTask).toHaveBeenCalledWith("t1");
    await waitFor(() => expect(result.current.columns.doing.items).toHaveLength(1));
  });
});
