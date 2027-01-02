import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "../../../shared/i18n";
import * as tasksApi from "../../tasks/api";
import type { Task } from "../../tasks/types";
import { useCalendar } from "../useCalendar";

vi.mock("../../tasks/api");

const makeTask = (overrides: Partial<Task> = {}): Task =>
  ({
    id: "t1",
    project_id: "p1",
    title: "Pagar conta",
    description: "",
    status: "todo",
    position: 0,
    due_at: "2027-01-10T14:00:00.000Z",
    tags: [],
    repeat: null,
    reminders: null,
    is_overdue: false,
    deleted_at: null,
    created_at: "2027-01-01T00:00:00.000Z",
    updated_at: "2027-01-01T00:00:00.000Z",
    ...overrides,
  }) as Task;

describe("useCalendar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads all pages via listEverything only when active", async () => {
    const t1 = makeTask({ id: "t1", title: "Primeira" });
    const t2 = makeTask({ id: "t2", title: "Segunda" });
    vi.mocked(tasksApi.listTasks)
      .mockResolvedValueOnce({ items: [t1], total: 2, page: 1, page_size: 100, has_more: true })
      .mockResolvedValueOnce({ items: [t2], total: 2, page: 2, page_size: 100, has_more: false });

    const showToast = vi.fn();
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ active }) => useCalendar({ active, showToast, onChange }),
      { initialProps: { active: false } },
    );

    expect(tasksApi.listTasks).not.toHaveBeenCalled();
    expect(result.current.tasks).toBeNull();

    rerender({ active: true });
    await waitFor(() => expect(result.current.tasks).toHaveLength(2));
    expect(result.current.tasks?.map((t) => t.id)).toEqual(["t1", "t2"]);
    expect(tasksApi.listTasks).toHaveBeenCalledTimes(2);
  });

  it("reschedules a task to another day and offers undo", async () => {
    const original = makeTask({ id: "t1", due_at: "2027-01-10T14:00:00.000Z" });
    vi.mocked(tasksApi.listTasks).mockResolvedValue({
      items: [original],
      total: 1,
      page: 1,
      page_size: 100,
      has_more: false,
    });
    vi.mocked(tasksApi.updateTask).mockResolvedValue(original);

    const showToast = vi.fn();
    const onChange = vi.fn();
    const { result } = renderHook(() => useCalendar({ active: true, showToast, onChange }));
    await waitFor(() => expect(result.current.tasks).toHaveLength(1));

    await act(async () => {
      await result.current.reschedule(original, "2027-01-15");
    });

    expect(tasksApi.updateTask).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ due_at: expect.stringContaining("2027-01-15") }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ onAction: expect.any(Function) }),
    );

    // Trigger undo from toast
    const undo = showToast.mock.calls[0]?.[0]?.onAction as (() => void) | undefined;
    expect(undo).toBeTypeOf("function");
    await act(async () => {
      undo?.();
    });
    expect(tasksApi.updateTask).toHaveBeenLastCalledWith("t1", { due_at: original.due_at });
  });

  it("moves repeating task to done with next_due_at and handles remove with undo", async () => {
    const repeating = makeTask({ id: "t1", repeat: "daily", status: "todo" });
    vi.mocked(tasksApi.listTasks).mockResolvedValue({
      items: [repeating],
      total: 1,
      page: 1,
      page_size: 100,
      has_more: false,
    });
    vi.mocked(tasksApi.updateTask).mockResolvedValue({ ...repeating, status: "done" });
    vi.mocked(tasksApi.deleteTask).mockResolvedValue(repeating);
    vi.mocked(tasksApi.restoreTask).mockResolvedValue(repeating);

    const showToast = vi.fn();
    const onChange = vi.fn();
    const { result } = renderHook(() => useCalendar({ active: true, showToast, onChange }));
    await waitFor(() => expect(result.current.tasks).toHaveLength(1));

    await act(async () => {
      await result.current.moveTo(repeating, "done");
    });
    expect(tasksApi.updateTask).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ status: "done", next_due_at: expect.any(String) }),
    );

    showToast.mockClear();
    await act(async () => {
      await result.current.remove(repeating);
    });
    expect(tasksApi.deleteTask).toHaveBeenCalledWith("t1");
    const undoRemove = showToast.mock.calls[0]?.[0]?.onAction as (() => void) | undefined;
    expect(undoRemove).toBeTypeOf("function");
    await act(async () => {
      undoRemove?.();
    });
    expect(tasksApi.restoreTask).toHaveBeenCalledWith("t1");
  });

  it("shows error toast and reloads when a calendar mutation fails", async () => {
    const item = makeTask({ id: "t1" });
    vi.mocked(tasksApi.listTasks).mockResolvedValue({
      items: [item],
      total: 1,
      page: 1,
      page_size: 100,
      has_more: false,
    });
    vi.mocked(tasksApi.deleteTask).mockRejectedValueOnce(new Error("fail"));

    const showToast = vi.fn();
    const onChange = vi.fn();
    const { result } = renderHook(() => useCalendar({ active: true, showToast, onChange }));
    await waitFor(() => expect(result.current.tasks).toHaveLength(1));

    await act(async () => {
      await result.current.remove(item);
    });

    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ tone: "error" }));
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.tasks).toHaveLength(1));
  });
});
