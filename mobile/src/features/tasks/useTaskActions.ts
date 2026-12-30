import { randomUUID } from "expo-crypto";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { nextDueOf } from "@web/shared/lib/repeat";
import { followingId, type Op } from "@/data/ops";
import type { Task, TaskFields, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { onDay } from "@/features/calendar/month";
import { useLanguage } from "@/i18n";
import { formatDue } from "@/i18n/format";
import { useToast } from "@/ui/Toast";
import { COLUMNS } from "@/features/projects/colors";
import { columnOf } from "./column";
import { copyTitle } from "./form";

export function useTaskActions() {
  const { store, tasks } = useAccount();
  const showToast = useToast();
  const { t } = useTranslation();
  const language = useLanguage();

  return useMemo(() => {
    const stamp = () => new Date().toISOString();
    const write = (...ops: Op[]) => void store.write(...ops);
    const say = (text: string, undo?: () => void) => showToast({ text, undo });

    const create = (projectId: string, fields: TaskFields) => {
      const id = randomUUID();
      write({ type: "task.create", id, at: stamp(), project_id: projectId, fields });
      return id;
    };
    const saysNext = (dueAt: string) => {
      const days = t("mobile.days", { returnObjects: true });
      return t("tasks.repeat.next", { when: formatDue(dueAt, language, days, new Date()) });
    };
    /** Takes a completed task back to where it was, and with it the next one it created. */
    const undo = ({ id, status, position, repeat }: Task) => {
      const at = stamp();
      const next = followingId(id);
      write(
        { type: "task.move", id, at, status, position },
        ...(repeat
          ? ([
              { type: "task.update", id, at, changes: { repeat } },
              { type: "task.delete", id: next, at },
              { type: "task.purge", id: next, at },
            ] satisfies Op[])
          : []),
      );
    };
    const restore = (task: Task) => {
      write({ type: "task.restore", id: task.id, at: stamp() });
      say(t("tasks.toast.restored"));
    };
    return {
      restore,
      create(projectId: string, fields: TaskFields) {
        const id = create(projectId, fields);
        say(t("tasks.toast.created"));
        return id;
      },
      /** `quiet` saves without the "task updated" notice. */
      update(task: Task, changes: Partial<TaskFields>, quiet = false) {
        if (Object.keys(changes).length === 0) return;
        const at = stamp();
        const status = changes.status ?? task.status;
        const next = nextDueOf({ ...task, ...changes, status: task.status }, status, new Date(at));
        write({ type: "task.update", id: task.id, at, changes, ...next });
        if (next.next_due_at) say(saysNext(next.next_due_at));
        else if (!quiet) say(t("tasks.toast.updated"));
      },
      /** The same hour on another day. A repetition keeps its rule: only this time moves. */
      reschedule(task: Task, day: Date) {
        if (!task.due_at) return;
        const { id, due_at } = task;
        const moved = onDay(due_at, day);
        write({ type: "task.update", id, at: stamp(), changes: { due_at: moved } });
        const when = formatDue(
          moved,
          language,
          t("mobile.days", { returnObjects: true }),
          new Date(),
        );
        say(t("mobile.calendar.moved", { when }), () =>
          write({ type: "task.update", id, at: stamp(), changes: { due_at } }),
        );
      },
      /** To the end of another column, or by some places inside the same one. */
      move(task: Task, status: TaskStatus, by = 0) {
        const column = columnOf(tasks, task.project_id ?? undefined, status);
        const index = column.findIndex(({ id }) => id === task.id);
        const position = index < 0 ? column.length : index + by;
        const at = stamp();
        const next = nextDueOf(task, status, new Date(at));
        write({ type: "task.move", id: task.id, at, status, position, ...next });
        if (next.next_due_at) say(saysNext(next.next_due_at), () => undo(task));
      },
      /** To a chosen place, in the same column or in another one. */
      place(task: Task, status: TaskStatus, position: number) {
        const at = stamp();
        const next = nextDueOf(task, status, new Date(at));
        write({ type: "task.move", id: task.id, at, status, position, ...next });
        if (next.next_due_at) say(saysNext(next.next_due_at), () => undo(task));
        else if (status !== task.status) {
          const { titleKey } = COLUMNS.find((column) => column.status === status)!;
          const back = { status: task.status, position: task.position };
          say(t("mobile.board.moved", { column: t(titleKey) }), () =>
            write({ type: "task.move", id: task.id, at: stamp(), ...back }),
          );
        }
      },
      /** Out of the lists that show only open tasks, so it offers a way back. */
      finish(task: Task) {
        this.move(task, "done");
        if (task.repeat) return;
        say(t("mobile.calendar.finished", { title: task.title }), () => undo(task));
      },
      duplicate(task: Task) {
        const { project_id, description, status, due_at, tags, repeat, reminders } = task;
        if (!project_id) return;
        const title = copyTitle(task.title);
        create(project_id, { title, description, status, due_at, tags, repeat, reminders });
        say(t("tasks.toast.duplicated"));
      },
      trash(task: Task) {
        write({ type: "task.delete", id: task.id, at: stamp() });
        say(t("tasks.toast.movedToTrash", { title: task.title }), () => restore(task));
      },
      purge(task: Task) {
        write({ type: "task.purge", id: task.id, at: stamp() });
        say(t("tasks.toast.purged"));
      },
    };
  }, [store, tasks, showToast, t, language]);
}
