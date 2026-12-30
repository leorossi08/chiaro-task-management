import { COLUMNS } from "@web/features/tasks/types";
import type { Project, TaskStatus } from "@/data/types";
import { useColors, type Colors } from "@/ui/theme";

export { COLUMNS };

export const SWATCHES = [
  "#a855f7",
  "#3b82f6",
  "#22c55e",
  "#06b6d4",
  "#eab308",
  "#f97316",
  "#ec4899",
  "#71717a",
];

export const colorKey = (status: TaskStatus) => `color_${status}` as const;

/** Where the shortcut on the card takes a task. */
export function nextColumn(status: TaskStatus) {
  const order = COLUMNS.findIndex((column) => column.status === status);
  return COLUMNS[(order + 1) % COLUMNS.length] ?? COLUMNS[0]!;
}

export const useColumnColors = (project: Project | null) => columnColors(project, useColors());

/** The colours chosen for the project, or the theme's. */
export function columnColors(project: Project | null, colors: Colors): Record<TaskStatus, string> {
  return {
    todo: project?.color_todo ?? colors.todo,
    doing: project?.color_doing ?? colors.doing,
    done: project?.color_done ?? colors.done,
  };
}
