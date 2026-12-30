import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { Project } from "../projects/api";
import { TaskCard } from "../tasks/TaskCard";
import { COLUMNS, type Task, type TaskStatus } from "../tasks/types";
import type { Calendar } from "./useCalendar";

/** What the two screens by due date receive from the page. */
export interface DueViewProps {
  calendar: Calendar;
  projects: Project[];
  onEdit: (task: Task) => void;
  onDetails: (task: Task) => void;
}

/** Only the colours that were chosen; the others keep the theme default. */
export const columnColors = (project: Project | null | undefined) =>
  Object.fromEntries(
    COLUMNS.map(({ status }) => [`--color-${status}`, project?.[`color_${status}`]]).filter(
      ([, color]) => color,
    ),
  ) as CSSProperties;

interface DueCardProps extends DueViewProps {
  task: Task;
  onFinish?: (task: Task) => void;
}

/** The card of the board, with the name and the colours of its project. */
export function DueCard({ task, calendar, projects, onEdit, onDetails, onFinish }: DueCardProps) {
  const { t } = useTranslation();
  const project = projects.find(({ id }) => id === task.project_id);
  return (
    <div style={columnColors(project)}>
      <TaskCard
        task={task}
        projectName={
          project && projects.length > 1 ? project.name || t("projects.defaultName") : undefined
        }
        onFinish={onFinish}
        onEdit={onEdit}
        onDetails={onDetails}
        onDuplicate={(id) => void calendar.duplicate(id)}
        onDelete={(item) => void calendar.remove(item)}
        onQuickMove={(_, status: TaskStatus) => void calendar.moveTo(task, status)}
      />
    </div>
  );
}
