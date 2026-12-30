import { COLUMNS } from "@web/features/tasks/types";
import type { Project, TaskStatus } from "@/data/types";
import { useColors } from "@/ui/theme";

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

/** The colours chosen for the project, or the theme's. */
export function useColumnColors(project: Project | null): Record<TaskStatus, string> {
  const colors = useColors();
  return {
    todo: project?.color_todo ?? colors.todo,
    doing: project?.color_doing ?? colors.doing,
    done: project?.color_done ?? colors.done,
  };
}
