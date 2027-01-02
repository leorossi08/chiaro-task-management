import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { formatDueDate } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { nextDueOf } from "../../shared/lib/repeat";
import type { ToastMessage } from "../../shared/ui/Toast";
import * as tasksApi from "./api";
import type { CreateTaskPayload, UpdateTaskPayload } from "./api";
import { useWrites } from "./useWrites";
import type { Task, TaskFilters, TaskStatus } from "./types";

const COLUMN_PAGE_SIZE = 20;

export interface ColumnState {
  items: Task[];
  total: number;
  page: number;
  hasMore: boolean;
  loadingMore: boolean;
}

type ColumnsMap = Record<TaskStatus, ColumnState>;

function emptyColumn(): ColumnState {
  return { items: [], total: 0, page: 1, hasMore: false, loadingMore: false };
}

function emptyBoard(): ColumnsMap {
  return { todo: emptyColumn(), doing: emptyColumn(), done: emptyColumn() };
}

export function useTasks(filters: TaskFilters, projectId: string | null) {
  const { t } = useTranslation();
  const [columns, setColumns] = useState<ColumnsMap>(emptyBoard);
  const [trash, setTrash] = useState<ColumnState>(emptyColumn);
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Ignores answers that arrive after the user already switched project or filter.
  const latestRequest = useRef(0);
  const columnsRef = useRef(columns);
  columnsRef.current = columns;
  const taskView =
    filters.view === "trash" ? "trash" : filters.view === "board" ? "board" : null;
  const taskViewRef = useRef(taskView);
  taskViewRef.current = taskView;
  const lastLoadedKeyRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const { write, readSettled } = useWrites();

  const showToast = useCallback((next: Omit<ToastMessage, "id">) => {
    setToast({ ...next, id: String(Date.now()) });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshTags = useCallback(async () => {
    if (!projectId) return;
    try {
      const res = await tasksApi.listTags(projectId);
      setTags(res.tags);
    } catch {
      // Non-blocking
    }
  }, [projectId]);

  const queryKey =
    taskView && projectId
      ? `${taskView}|${projectId}|${filters.search}|${filters.tag}|${filters.overdue}|${filters.sort}`
      : null;

  const fetchAll = useCallback(
    async (quiet = false) => {
      if (!projectId || !taskView) return;
      const request = ++latestRequest.current;
      if (!quiet) setLoading(true);
      setError(null);
      try {
        if (taskView === "trash") {
          const res = await readSettled(() =>
            tasksApi.listTasks({
              project_id: projectId,
              deleted: true,
              search: filters.search,
              tag: filters.tag,
              sort: filters.sort,
              page: 1,
              page_size: COLUMN_PAGE_SIZE,
            }),
          );
          if (request !== latestRequest.current) return;
          setTrash({
            items: res.items,
            total: res.total,
            page: res.page,
            hasMore: res.has_more,
            loadingMore: false,
          });
        } else {
          const [todoRes, doingRes, doneRes, tagsRes] = await readSettled(() =>
            Promise.all([
              tasksApi.listTasks({
                project_id: projectId,
                status: "todo",
                search: filters.search,
                tag: filters.tag,
                overdue: filters.overdue,
                sort: filters.sort,
                page: 1,
                page_size: COLUMN_PAGE_SIZE,
              }),
              tasksApi.listTasks({
                project_id: projectId,
                status: "doing",
                search: filters.search,
                tag: filters.tag,
                overdue: filters.overdue,
                sort: filters.sort,
                page: 1,
                page_size: COLUMN_PAGE_SIZE,
              }),
              tasksApi.listTasks({
                project_id: projectId,
                status: "done",
                search: filters.search,
                tag: filters.tag,
                overdue: filters.overdue,
                sort: filters.sort,
                page: 1,
                page_size: COLUMN_PAGE_SIZE,
              }),
              tasksApi.listTags(projectId),
            ]),
          );
          if (request !== latestRequest.current) return;

          setColumns({
            todo: {
              items: todoRes.items,
              total: todoRes.total,
              page: todoRes.page,
              hasMore: todoRes.has_more,
              loadingMore: false,
            },
            doing: {
              items: doingRes.items,
              total: doingRes.total,
              page: doingRes.page,
              hasMore: doingRes.has_more,
              loadingMore: false,
            },
            done: {
              items: doneRes.items,
              total: doneRes.total,
              page: doneRes.page,
              hasMore: doneRes.has_more,
              loadingMore: false,
            },
          });
          setTags(tagsRes.tags);
        }
        lastLoadedKeyRef.current = queryKey;
        dirtyRef.current = false;
      } catch (err) {
        if (request === latestRequest.current) setError(translateApiError(err, t));
      } finally {
        if (request === latestRequest.current) setLoading(false);
      }
    },
    [
      filters.overdue,
      filters.search,
      filters.sort,
      filters.tag,
      projectId,
      queryKey,
      readSettled,
      t,
      taskView,
    ],
  );

  useEffect(() => {
    if (!queryKey) {
      setLoading(false);
      return;
    }
    if (queryKey === lastLoadedKeyRef.current) {
      if (dirtyRef.current) {
        dirtyRef.current = false;
        void fetchAll(true);
      }
      return;
    }
    void fetchAll();
  }, [fetchAll, queryKey]);

  const loadMoreColumn = useCallback(
    async (status: TaskStatus) => {
      const col = columnsRef.current[status];
      if (!col.hasMore || col.loadingMore) return;
      const nextPage = col.page + 1;
      setColumns((prev) => ({
        ...prev,
        [status]: { ...prev[status], loadingMore: true },
      }));
      try {
        const res = await tasksApi.listTasks({
          project_id: projectId ?? undefined,
          status,
          search: filters.search,
          tag: filters.tag,
          overdue: filters.overdue,
          sort: filters.sort,
          page: nextPage,
          page_size: COLUMN_PAGE_SIZE,
        });
        setColumns((prev) => ({
          ...prev,
          [status]: {
            items: [...prev[status].items, ...res.items],
            total: res.total,
            page: res.page,
            hasMore: res.has_more,
            loadingMore: false,
          },
        }));
      } catch (err) {
        setColumns((prev) => ({
          ...prev,
          [status]: { ...prev[status], loadingMore: false },
        }));
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [filters.overdue, filters.search, filters.sort, filters.tag, projectId, showToast, t],
  );

  /** The API made the next task of a repetition and may have removed an old one. */
  const showNext = useCallback(
    (nextDueAt: string) => {
      if (taskViewRef.current) void fetchAll(true);
      else dirtyRef.current = true;
      const when = formatDueDate(nextDueAt, getActiveLanguage()) ?? "";
      showToast({ text: t("tasks.repeat.next", { when }) });
    },
    [fetchAll, showToast, t],
  );

  const createTask = useCallback(
    async (payload: CreateTaskPayload) => {
      const targetId = payload.project_id ?? projectId ?? undefined;
      const created = await write(() => tasksApi.createTask({ ...payload, project_id: targetId }));
      // A task sent to another project must not show up on this board.
      if (targetId !== (projectId ?? undefined)) {
        showToast({ text: t("tasks.toast.createdElsewhere") });
        return created;
      }
      setColumns((prev) => ({
        ...prev,
        [created.status]: {
          ...prev[created.status],
          items: [...prev[created.status].items, created],
          total: prev[created.status].total + 1,
        },
      }));
      void refreshTags();
      showToast({ text: t("tasks.toast.created") });
      return created;
    },
    [projectId, refreshTags, showToast, t, write],
  );

  const updateTask = useCallback(
    async (taskId: string, payload: UpdateTaskPayload, quiet = false) => {
      const updated = await write(() => tasksApi.updateTask(taskId, payload));
      setColumns((prev) => {
        // The calendar also edits tasks of other projects.
        if (updated.project_id !== projectId) return prev;
        const next: ColumnsMap = {
          todo: { ...prev.todo, items: prev.todo.items.filter((item) => item.id !== taskId) },
          doing: { ...prev.doing, items: prev.doing.items.filter((item) => item.id !== taskId) },
          done: { ...prev.done, items: prev.done.items.filter((item) => item.id !== taskId) },
        };
        for (const key of ["todo", "doing", "done"] as const) {
          if (next[key].items.length !== prev[key].items.length) {
            next[key].total = Math.max(0, prev[key].total - 1);
          }
        }
        next[updated.status] = {
          ...next[updated.status],
          items: [...next[updated.status].items, updated].sort((a, b) => a.position - b.position),
          total: next[updated.status].total + 1,
        };
        return next;
      });
      void refreshTags();
      if (payload.next_due_at) showNext(payload.next_due_at);
      else if (!quiet) showToast({ text: t("tasks.toast.updated") });
      return updated;
    },
    [projectId, refreshTags, showNext, showToast, t, write],
  );

  const moveTaskOptimistic = useCallback(
    async (taskId: string, targetStatus: TaskStatus, targetPosition: number) => {
      const currentColumns = columnsRef.current;
      let moving: Task | undefined;
      let sourceStatus: TaskStatus | undefined;

      for (const status of ["todo", "doing", "done"] as const) {
        const found = currentColumns[status].items.find((item) => item.id === taskId);
        if (found) {
          moving = found;
          sourceStatus = status;
          break;
        }
      }
      if (!moving || !sourceStatus) return;

      const fromStatus = sourceStatus;
      const updatedMoving: Task = { ...moving, status: targetStatus, position: targetPosition };
      setColumns((prev) => {
        const sourceItems = prev[fromStatus].items
          .filter((item) => item.id !== taskId)
          .map((item, idx) => ({ ...item, position: idx }));
        const targetBase =
          fromStatus === targetStatus
            ? sourceItems
            : prev[targetStatus].items.filter((item) => item.id !== taskId);
        const clamped = Math.min(Math.max(0, targetPosition), targetBase.length);
        const nextTarget = [...targetBase];
        nextTarget.splice(clamped, 0, updatedMoving);
        const reindexedTarget = nextTarget.map((item, idx) => ({ ...item, position: idx }));

        if (fromStatus === targetStatus) {
          return {
            ...prev,
            [targetStatus]: { ...prev[targetStatus], items: reindexedTarget },
          };
        }
        return {
          ...prev,
          [fromStatus]: {
            ...prev[fromStatus],
            items: sourceItems,
            total: Math.max(0, prev[fromStatus].total - 1),
          },
          [targetStatus]: {
            ...prev[targetStatus],
            items: reindexedTarget,
            total: prev[targetStatus].total + 1,
          },
        };
      });

      try {
        const next = nextDueOf(moving, targetStatus, new Date());
        await write(() =>
          tasksApi.moveTask(taskId, {
            status: targetStatus,
            position: targetPosition,
            ...next,
          }),
        );
        if (next.next_due_at) showNext(next.next_due_at);
      } catch (err) {
        // Reconcile with the server after any concurrent writes settle, rather than restoring a stale snapshot.
        void fetchAll(true);
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [fetchAll, showNext, showToast, t, write],
  );

  const duplicateTask = useCallback(
    async (taskId: string) => {
      try {
        const copy = await write(() => tasksApi.duplicateTask(taskId));
        setColumns((prev) => ({
          ...prev,
          [copy.status]: {
            ...prev[copy.status],
            items: [...prev[copy.status].items, copy],
            total: prev[copy.status].total + 1,
          },
        }));
        showToast({ text: t("tasks.toast.duplicated") });
      } catch (err) {
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [showToast, t, write],
  );

  const restoreTask = useCallback(
    async (taskId: string) => {
      try {
        await write(() => tasksApi.restoreTask(taskId));
        setTrash((prev) => ({
          ...prev,
          items: prev.items.filter((item) => item.id !== taskId),
          total: Math.max(0, prev.total - 1),
        }));
        if (taskViewRef.current === "board") {
          void fetchAll(true);
        } else {
          dirtyRef.current = true;
        }
        void refreshTags();
        showToast({ text: t("tasks.toast.restored") });
      } catch (err) {
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [fetchAll, refreshTags, showToast, t, write],
  );

  const deleteTaskOptimistic = useCallback(
    async (task: Task) => {
      setColumns((prev) => ({
        ...prev,
        [task.status]: {
          ...prev[task.status],
          items: prev[task.status].items.filter((item) => item.id !== task.id),
          total: Math.max(0, prev[task.status].total - 1),
        },
      }));

      try {
        await write(() => tasksApi.deleteTask(task.id));
        void refreshTags();
        showToast({
          text: t("tasks.toast.movedToTrash", { title: task.title }),
          actionLabel: t("common.undo"),
          onAction: () => {
            void restoreTask(task.id);
          },
        });
      } catch (err) {
        void fetchAll(true);
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [fetchAll, refreshTags, restoreTask, showToast, t, write],
  );

  const purgeTask = useCallback(
    async (taskId: string) => {
      setTrash((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== taskId),
        total: Math.max(0, prev.total - 1),
      }));
      try {
        await write(() => tasksApi.purgeTask(taskId));
        showToast({ text: t("tasks.toast.purged") });
      } catch (err) {
        void fetchAll(true);
        showToast({
          text: translateApiError(err, t),
          tone: "error",
        });
      }
    },
    [fetchAll, showToast, t, write],
  );

  const refreshQuietly = useCallback(() => {
    if (taskViewRef.current) void fetchAll(true);
    else dirtyRef.current = true;
  }, [fetchAll]);

  return {
    columns,
    trash,
    tags,
    loading,
    error,
    toast,
    dismissToast: () => setToast(null),
    showToast,
    refresh: () => fetchAll(),
    refreshQuietly,
    loadMoreColumn,
    createTask,
    updateTask,
    moveTaskOptimistic,
    duplicateTask,
    deleteTaskOptimistic,
    restoreTask,
    purgeTask,
  };
}
