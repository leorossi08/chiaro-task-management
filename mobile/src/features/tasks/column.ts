import { nextDueOf } from "@web/shared/lib/repeat";
import type { Op } from "@/data/ops";
import type { Task, TaskStatus } from "@/data/types";

export const columnOf = (tasks: Task[], projectId: string | undefined, status: TaskStatus) =>
  tasks.filter(
    (task) => task.project_id === projectId && task.status === status && !task.deleted_at,
  );

/**
 * The place a finger points at, among the other cards of a column: after every card whose
 * middle it has passed. Cards far from the screen have no middle, because the list drops them.
 */
export function placeAt(middles: (number | null)[], y: number): number {
  const passed = middles.findLastIndex((middle) => middle !== null && middle < y);
  if (passed >= 0) return passed + 1;
  return Math.max(
    0,
    middles.findIndex((middle) => middle !== null),
  );
}

/** Takes a task to the end of Done. Null when there is nothing left to finish. */
export function finishOp(tasks: Task[], id: string, at: string): Op | null {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.deleted_at || task.status === "done") return null;
  const position = columnOf(tasks, task.project_id ?? undefined, "done").length;
  const next = nextDueOf(task, "done", new Date(at));
  return { type: "task.move", id, at, status: "done", position, ...next };
}
