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

  it("reads each column and the trash whole, so no card repeats or goes missing", async () => {
    const { rerender } = await openBoard();
    rerender({ filters: { ...board, view: "trash" } });
    await waitFor(() => expect(api.listTasks).toHaveBeenCalledWith(expect.objectContaining({ deleted: true })));
    // An account holds at most 100 tasks: one page of 100 is everything.
    for (const [params] of vi.mocked(api.listTasks).mock.calls) {
      expect(params).toMatchObject({ page: 1, page_size: 100 });
    }
  });

  it("leaves a task edited elsewhere off the board until it reads the board again", async () => {
    const other = { ...task("todo"), id: "t9", title: "Só no calendário" };
    vi.mocked(api.updateTask).mockResolvedValue({ ...other, title: "Editada" });
    const { result } = await openBoard();

    await act(async () => {
      await result.current.updateTask("t9", { title: "Editada" });
    });

    expect(result.current.columns.todo.items).toHaveLength(0);
    expect(result.current.columns.todo.total).toBe(0);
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
