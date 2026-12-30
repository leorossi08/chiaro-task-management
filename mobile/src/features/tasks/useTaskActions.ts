import { randomUUID } from "expo-crypto";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Op } from "@/data/ops";
import type { Task, TaskFields, TaskStatus } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { useToast } from "@/ui/Toast";
import { copyTitle } from "./form";

export const isOverdue = (task: Task, now: Date) =>
  task.due_at !== null && task.status !== "done" && Date.parse(task.due_at) < now.getTime();

export const columnOf = (tasks: Task[], projectId: string | undefined, status: TaskStatus) =>
  tasks.filter(
    (task) => task.project_id === projectId && task.status === status && !task.deleted_at,
  );

export function useTaskActions() {
  const { store, tasks } = useAccount();
  const showToast = useToast();
  const { t } = useTranslation();

  return useMemo(() => {
    const stamp = () => new Date().toISOString();
    const write = (...ops: Op[]) => void store.write(...ops);
    const say = (text: string, undo?: () => void) => showToast({ text, undo });

    const create = (projectId: string, fields: TaskFields) => {
      const id = randomUUID();
      write({ type: "task.create", id, at: stamp(), project_id: projectId, fields });
    };
    const restore = (task: Task) => {
      write({ type: "task.restore", id: task.id, at: stamp() });
      say(t("tasks.toast.restored"));
    };
    return {
      restore,
      create(projectId: string, fields: TaskFields) {
        create(projectId, fields);
        say(t("tasks.toast.created"));
      },
      update(task: Task, changes: Partial<TaskFields>) {
        if (Object.keys(changes).length === 0) return;
        write({ type: "task.update", id: task.id, at: stamp(), changes });
        say(t("tasks.toast.updated"));
      },
      /** To the end of another column, or by some places inside the same one. */
      move(task: Task, status: TaskStatus, by = 0) {
        const column = columnOf(tasks, task.project_id ?? undefined, status);
        const index = column.findIndex(({ id }) => id === task.id);
        const position = index < 0 ? column.length : index + by;
        write({ type: "task.move", id: task.id, at: stamp(), status, position });
      },
      duplicate({ project_id, title, description, status, due_at, tags }: Task) {
        if (!project_id) return;
        create(project_id, { title: copyTitle(title), description, status, due_at, tags });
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
  }, [store, tasks, showToast, t]);
}
