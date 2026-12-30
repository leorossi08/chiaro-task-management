import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { formatDueDate } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { nextDueOf, readRepeat, writeRepeat } from "../../shared/lib/repeat";
import type { ToastMessage } from "../../shared/ui/Toast";
import * as tasksApi from "../tasks/api";
import type { UpdateTaskPayload } from "../tasks/api";
import type { Task, TaskStatus } from "../tasks/types";
import { moveToDay } from "./dates";

async function listEverything(): Promise<Task[]> {
  const tasks: Task[] = [];
  for (let page = 1; ; page++) {
    const res = await tasksApi.listTasks({ sort: "due_asc", page, page_size: 100 });
    tasks.push(...res.items);
    if (!res.has_more) return tasks;
  }
}

interface CalendarOptions {
  active: boolean;
  showToast: (toast: Omit<ToastMessage, "id">) => void;
  /** The board keeps its own copy of the tasks. */
  onChange: () => void;
}

/** The tasks of every project, for the screens that go by due date. */
export function useCalendar({ active, showToast, onChange }: CalendarOptions) {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Ignores answers that a newer request or change has made old.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setError(null);
    try {
      const loaded = await listEverything();
      if (request === latest.current) setTasks(loaded);
    } catch (err) {
      if (request === latest.current) setError(translateApiError(err, t));
    }
  }, [t]);

  useEffect(() => {
    if (active) void reload();
  }, [active, reload]);

  /** Shows the change at once. Afterwards, the list of the API is the one that counts. */
  const run = useCallback(
    async (optimistic: (tasks: Task[]) => Task[], request: () => Promise<unknown>) => {
      latest.current++;
      setTasks((current) => current && optimistic(current));
      try {
        await request();
        onChange();
        return true;
      } catch (err) {
        showToast({ text: translateApiError(err, t), tone: "error" });
        return false;
      } finally {
        void reload();
      }
    },
    [onChange, reload, showToast, t],
  );

  const change = useCallback(
    (task: Task, shown: Partial<Task>, payload: UpdateTaskPayload) =>
      run(
        (current) =>
          current.map((item) => {
            if (item.id !== task.id) return item;
            const next = { ...item, ...shown };
            const late = next.due_at !== null && new Date(next.due_at) < new Date();
            return { ...next, is_overdue: late && next.status !== "done" };
          }),
        () => tasksApi.updateTask(task.id, payload),
      ),
    [run],
  );

  const moveTo = useCallback(
    async (task: Task, status: TaskStatus) => {
      const next = nextDueOf(task, status, new Date());
      if (!(await change(task, { status }, { status, ...next }))) return;
      if (next.next_due_at) {
        const when = formatDueDate(next.next_due_at, getActiveLanguage()) ?? "";
        showToast({ text: t("tasks.repeat.next", { when }) });
      } else if (status === "done") {
        showToast({
          text: t("calendar.finished", { title: task.title }),
          actionLabel: t("common.undo"),
          onAction: () => void change(task, { status: task.status }, { status: task.status }),
        });
      }
    },
    [change, showToast, t],
  );

  /** Another day at the same hour. A monthly repetition follows it, as in the form. */
  const reschedule = useCallback(
    async (task: Task, day: string) => {
      if (!task.due_at) return;
      const due_at = moveToDay(task.due_at, day);
      if (due_at === task.due_at) return;
      const repeat = writeRepeat(readRepeat(task.repeat), due_at, task.repeat);
      if (!(await change(task, { due_at, repeat }, { due_at, repeat }))) return;
      const before = { due_at: task.due_at, repeat: task.repeat };
      showToast({
        text: t("calendar.moved", {
          title: task.title,
          when: new Intl.DateTimeFormat(getActiveLanguage(), {
            weekday: "short",
            day: "numeric",
            month: "short",
          })
            .format(new Date(due_at))
            // The sentence has its own full stop.
            .replace(/\.$/, ""),
        }),
        actionLabel: t("common.undo"),
        onAction: () => void change(task, before, before),
      });
    },
    [change, showToast, t],
  );

  const duplicate = useCallback(
    async (taskId: string) => {
      const done = await run((current) => current, () => tasksApi.duplicateTask(taskId));
      if (done) showToast({ text: t("tasks.toast.duplicated") });
    },
    [run, showToast, t],
  );

  const remove = useCallback(
    async (task: Task) => {
      const without = (current: Task[]) => current.filter(({ id }) => id !== task.id);
      if (!(await run(without, () => tasksApi.deleteTask(task.id)))) return;
      showToast({
        text: t("tasks.toast.movedToTrash", { title: task.title }),
        actionLabel: t("common.undo"),
        onAction: () => void run((current) => current, () => tasksApi.restoreTask(task.id)),
      });
    },
    [run, showToast, t],
  );

  return { tasks, error, reload, moveTo, reschedule, duplicate, remove };
}

export type Calendar = ReturnType<typeof useCalendar>;
