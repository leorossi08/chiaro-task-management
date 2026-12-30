import type { Op } from "@/data/ops";
import type { Task, TaskStatus } from "@/data/types";

export const columnOf = (tasks: Task[], projectId: string | undefined, status: TaskStatus) =>
  tasks.filter(
    (task) => task.project_id === projectId && task.status === status && !task.deleted_at,
  );

/** Takes a task to the end of Done. Null when there is nothing left to finish. */
export function finishOp(tasks: Task[], id: string, at: string): Op | null {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.deleted_at || task.status === "done") return null;
  const position = columnOf(tasks, task.project_id ?? undefined, "done").length;
  return { type: "task.move", id, at, status: "done", position };
}
