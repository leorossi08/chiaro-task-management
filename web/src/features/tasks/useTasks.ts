import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../shared/lib/api";
import type { ToastMessage } from "../../shared/ui/Toast";
import * as tasksApi from "./api";
import type { CreateTaskPayload, UpdateTaskPayload } from "./api";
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

export function useTasks(filters: TaskFilters) {
  const [columns, setColumns] = useState<ColumnsMap>(emptyBoard);
  const [trash, setTrash] = useState<ColumnState>(emptyColumn);
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((next: Omit<ToastMessage, "id">) => {
    setToast({ ...next, id: String(Date.now()) });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshTags = useCallback(async () => {
    try {
      const res = await tasksApi.listTags();
      setTags(res.tags);
    } catch {
      // Non-blocking
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (filters.view === "trash") {
        const res = await tasksApi.listTasks({
          deleted: true,
          search: filters.search,
          tag: filters.tag,
          sort: filters.sort,
          page: 1,
          page_size: COLUMN_PAGE_SIZE,
        });
        setTrash({
          items: res.items,
          total: res.total,
          page: res.page,
          hasMore: res.has_more,
          loadingMore: false,
        });
      } else {
        const [todoRes, doingRes, doneRes, tagsRes] = await Promise.all([
          tasksApi.listTasks({
            status: "todo",
            search: filters.search,
            tag: filters.tag,
            overdue: filters.overdue,
            sort: filters.sort,
            page: 1,
            page_size: COLUMN_PAGE_SIZE,
          }),
          tasksApi.listTasks({
            status: "doing",
            search: filters.search,
            tag: filters.tag,
            overdue: filters.overdue,
            sort: filters.sort,
            page: 1,
            page_size: COLUMN_PAGE_SIZE,
          }),
          tasksApi.listTasks({
            status: "done",
            search: filters.search,
            tag: filters.tag,
            overdue: filters.overdue,
            sort: filters.sort,
            page: 1,
            page_size: COLUMN_PAGE_SIZE,
          }),
          tasksApi.listTags(),
        ]);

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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao carregar tarefas.");
    } finally {
      setLoading(false);
    }
  }, [filters.overdue, filters.search, filters.sort, filters.tag, filters.view]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const loadMoreColumn = useCallback(
    async (status: TaskStatus) => {
      const col = columns[status];
      if (!col.hasMore || col.loadingMore) return;
      const nextPage = col.page + 1;
      setColumns((prev) => ({
        ...prev,
        [status]: { ...prev[status], loadingMore: true },
      }));
      try {
        const res = await tasksApi.listTasks({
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
          text: err instanceof ApiError ? err.message : "Erro ao carregar mais tarefas.",
          tone: "error",
        });
      }
    },
    [columns, filters.overdue, filters.search, filters.sort, filters.tag, showToast],
  );

  const createTask = useCallback(
    async (payload: CreateTaskPayload) => {
      const created = await tasksApi.createTask(payload);
      setColumns((prev) => ({
        ...prev,
        [created.status]: {
          ...prev[created.status],
          items: [...prev[created.status].items, created],
          total: prev[created.status].total + 1,
        },
      }));
      void refreshTags();
      showToast({ text: "Tarefa criada." });
      return created;
    },
    [refreshTags, showToast],
  );

  const updateTask = useCallback(
    async (taskId: string, payload: UpdateTaskPayload) => {
      const updated = await tasksApi.updateTask(taskId, payload);
      setColumns((prev) => {
        const next: ColumnsMap = {
          todo: { ...prev.todo, items: prev.todo.items.filter((t) => t.id !== taskId) },
          doing: { ...prev.doing, items: prev.doing.items.filter((t) => t.id !== taskId) },
          done: { ...prev.done, items: prev.done.items.filter((t) => t.id !== taskId) },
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
      showToast({ text: "Tarefa atualizada." });
      return updated;
    },
    [refreshTags, showToast],
  );

  const moveTaskOptimistic = useCallback(
    async (taskId: string, targetStatus: TaskStatus, targetPosition: number) => {
      const snapshot = columns;
      let moving: Task | undefined;
      let sourceStatus: TaskStatus | undefined;

      for (const status of ["todo", "doing", "done"] as const) {
        const found = columns[status].items.find((t) => t.id === taskId);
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
          .filter((t) => t.id !== taskId)
          .map((t, idx) => ({ ...t, position: idx }));
        const targetBase =
          fromStatus === targetStatus
            ? sourceItems
            : prev[targetStatus].items.filter((t) => t.id !== taskId);
        const clamped = Math.min(Math.max(0, targetPosition), targetBase.length);
        const nextTarget = [...targetBase];
        nextTarget.splice(clamped, 0, updatedMoving);
        const reindexedTarget = nextTarget.map((t, idx) => ({ ...t, position: idx }));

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
        await tasksApi.moveTask(taskId, { status: targetStatus, position: targetPosition });
      } catch (err) {
        setColumns(snapshot);
        showToast({
          text: err instanceof ApiError ? err.message : "Não foi possível mover a tarefa.",
          tone: "error",
        });
      }
    },
    [columns, showToast],
  );

  const duplicateTask = useCallback(
    async (taskId: string) => {
      try {
        const copy = await tasksApi.duplicateTask(taskId);
        setColumns((prev) => ({
          ...prev,
          [copy.status]: {
            ...prev[copy.status],
            items: [...prev[copy.status].items, copy],
            total: prev[copy.status].total + 1,
          },
        }));
        showToast({ text: "Tarefa duplicada." });
      } catch (err) {
        showToast({
          text: err instanceof ApiError ? err.message : "Erro ao duplicar tarefa.",
          tone: "error",
        });
      }
    },
    [showToast],
  );

  const restoreTask = useCallback(
    async (taskId: string) => {
      try {
        await tasksApi.restoreTask(taskId);
        setTrash((prev) => ({
          ...prev,
          items: prev.items.filter((t) => t.id !== taskId),
          total: Math.max(0, prev.total - 1),
        }));
        if (filters.view === "board") {
          void fetchAll();
        }
        void refreshTags();
        showToast({ text: "Tarefa restaurada." });
      } catch (err) {
        showToast({
          text: err instanceof ApiError ? err.message : "Erro ao restaurar tarefa.",
          tone: "error",
        });
      }
    },
    [fetchAll, filters.view, refreshTags, showToast],
  );

  const deleteTaskOptimistic = useCallback(
    async (task: Task) => {
      const snapshot = columns;
      setColumns((prev) => ({
        ...prev,
        [task.status]: {
          ...prev[task.status],
          items: prev[task.status].items.filter((t) => t.id !== task.id),
          total: Math.max(0, prev[task.status].total - 1),
        },
      }));

      try {
        await tasksApi.deleteTask(task.id);
        void refreshTags();
        showToast({
          text: `"${task.title}" movida para a lixeira.`,
          actionLabel: "Desfazer",
          onAction: () => {
            void restoreTask(task.id);
          },
        });
      } catch (err) {
        setColumns(snapshot);
        showToast({
          text: err instanceof ApiError ? err.message : "Erro ao excluir tarefa.",
          tone: "error",
        });
      }
    },
    [columns, refreshTags, restoreTask, showToast],
  );

  const purgeTask = useCallback(
    async (taskId: string) => {
      const snapshot = trash;
      setTrash((prev) => ({
        ...prev,
        items: prev.items.filter((t) => t.id !== taskId),
        total: Math.max(0, prev.total - 1),
      }));
      try {
        await tasksApi.purgeTask(taskId);
        showToast({ text: "Tarefa excluída permanentemente." });
      } catch (err) {
        setTrash(snapshot);
        showToast({
          text: err instanceof ApiError ? err.message : "Erro ao excluir permanentemente.",
          tone: "error",
        });
      }
    },
    [showToast, trash],
  );

  return {
    columns,
    trash,
    tags,
    loading,
    error,
    toast,
    dismissToast: () => setToast(null),
    showToast,
    refresh: fetchAll,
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
