import { defaultAnimateLayoutChanges, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Copy,
  FileText,
  Folder,
  GripVertical,
  Pencil,
  Repeat,
  Tag,
  Trash2,
} from "lucide-react";
import type { MouseEvent, PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { formatDueDate } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { describeRepeat } from "../../shared/lib/repeat";
import { plainText } from "./plainText";
import { oneColumn } from "./oneColumn";
import { COLUMNS, type Task, type TaskStatus } from "./types";

interface TaskCardProps {
  task: Task;
  /** Shown where tasks of several projects come together. */
  projectName?: string;
  /** How far it moves away for a card dragged from another column. Only during a drag. */
  shift?: number;
  /** Puts a button to finish the task in the place of the one that moves it. */
  onFinish?: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDetails: (task: Task) => void;
  onDuplicate: (taskId: string) => void;
  onDelete: (task: Task) => void;
  onQuickMove: (taskId: string, nextStatus: TaskStatus) => void;
}

/** The last column has no shortcut. */
const NEXT_STATUS: Partial<
  Record<
    TaskStatus,
    { status: TaskStatus; titleKey: "tasks.columns.doingTitle" | "tasks.columns.doneTitle" }
  >
> = {
  todo: { status: "doing", titleKey: "tasks.columns.doingTitle" },
  doing: { status: "done", titleKey: "tasks.columns.doneTitle" },
};

const SHIFT = "transform 200ms cubic-bezier(0.2, 0, 0, 1)";

const COLUMN_BORDER: Record<TaskStatus, string> = {
  todo: "border-todo/70 hover:border-todo",
  doing: "border-doing/70 hover:border-doing",
  done: "border-done/70 hover:border-done",
};

function stopDragPropagation(event: PointerEvent | MouseEvent) {
  event.stopPropagation();
}

function RepeatSign({ rule, locale }: { rule: string; locale: string }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1" title={t("tasks.repeat.label")}>
      <Repeat className="h-3 w-3 text-subtle" />
      {describeRepeat(rule, locale, {
        daily: t("tasks.repeat.daily"),
        monthly: (day) => t("tasks.repeat.everyDay", { day }),
      })}
    </span>
  );
}

export function TaskCardOverlay({ task }: { task: Task }) {
  const { i18n } = useTranslation();
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US" ? i18n.language : getActiveLanguage();
  const formattedDue = formatDueDate(task.due_at, locale);

  return (
    <article
      data-testid="task-card-overlay"
      className={`rounded-[8px] border bg-surface p-4 cursor-grabbing select-none max-sm:h-full max-sm:shadow-lg sm:rotate-[1deg] ${
        task.is_overdue ? "border-danger-strong" : COLUMN_BORDER[task.status]
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex-1 py-0.5 text-left text-sm font-medium leading-snug text-fg">
          {task.title}
        </span>
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-fg">
          <GripVertical className="h-3.5 w-3.5" />
        </span>
      </div>

      {task.description ? (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
          {plainText(task.description)}
        </p>
      ) : null}

      {task.tags.length > 0 || formattedDue ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
          {task.tags.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3 w-3 text-subtle" />
              {task.tags.join(" · ")}
            </span>
          ) : null}
          {task.tags.length > 0 && formattedDue ? <span className="text-faint">·</span> : null}
          {formattedDue ? (
            <span
              className={`inline-flex items-center gap-1 ${
                task.is_overdue ? "text-danger" : "text-muted"
              }`}
            >
              {task.is_overdue ? (
                <AlertCircle className="h-3 w-3" />
              ) : (
                <Calendar className="h-3 w-3 text-subtle" />
              )}
              {formattedDue}
            </span>
          ) : null}
          {task.repeat ? <RepeatSign rule={task.repeat} locale={locale} /> : null}
        </div>
      ) : null}
    </article>
  );
}

export function TaskCard({
  task,
  projectName,
  shift,
  onFinish,
  onEdit,
  onDetails,
  onDuplicate,
  onDelete,
  onQuickMove,
}: TaskCardProps) {
  const { t, i18n } = useTranslation();
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US" ? i18n.language : getActiveLanguage();

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status, task },
    // On a phone the place was already open, and the cards below must not move again.
    animateLayoutChanges: (change) => !oneColumn() && defaultAnimateLayoutChanges(change),
  });

  const style = {
    transform: CSS.Transform.toString(transform) ?? (shift ? `translateY(${shift}px)` : undefined),
    // Without a drag, the cards are already in their places.
    transition: transition ?? (shift === undefined ? undefined : SHIFT),
  };

  const formattedDue = formatDueDate(task.due_at, locale);
  const nextCol = NEXT_STATUS[task.status];
  const nextColLabel = nextCol ? t(nextCol.titleKey) : "";
  const currentColumnDef = COLUMNS.find((col) => col.status === task.status);
  const currentColLabel = currentColumnDef ? t(currentColumnDef.labelKey) : task.status;

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid="task-card"
      data-task-id={task.id}
      className={`group rounded-[8px] border p-4 transition-colors select-none ${onFinish ? "" : "cursor-grab active:cursor-grabbing"} ${
        isDragging
          ? "border-dashed border-line-strong bg-sunken opacity-40"
          : task.is_overdue
            ? "border-danger-line bg-surface hover:border-danger-strong"
            : `bg-surface ${COLUMN_BORDER[task.status]}`
      }`}
      {...listeners}
    >
      <div className="flex items-start justify-between gap-2">
        {onFinish ? (
          <button
            type="button"
            onClick={() => onFinish(task)}
            aria-label={t("calendar.finish", { title: task.title })}
            title={t("calendar.finishTitle")}
            className="group/finish -m-2 inline-flex h-10 w-10 shrink-0 items-center justify-center cursor-pointer touch-manipulation"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-line-strong text-transparent group-hover/finish:border-done group-hover/finish:text-done">
              <Check className="h-3 w-3" />
            </span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="flex-1 py-0.5 text-left text-sm font-medium leading-snug text-fg hover:underline underline-offset-4 cursor-pointer"
        >
          {task.title}
        </button>

        {/* Nowhere to drag to in the list of today. */}
        {onFinish ? null : (
          <button
            type="button"
            aria-label={t("tasks.card.dragLabel", { title: task.title })}
            title={t("tasks.card.currentColumnTitle", { column: currentColLabel })}
            className="inline-flex h-8 w-8 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-[6px] text-subtle group-hover:text-fg cursor-grab active:cursor-grabbing touch-none"
            {...attributes}
          >
            <GripVertical className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
        )}
      </div>

      {task.description ? (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
          {plainText(task.description)}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
          {projectName ? (
            <span className="inline-flex items-center gap-1">
              <Folder className="h-3 w-3 text-subtle" />
              {projectName}
            </span>
          ) : null}
          {task.tags.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3 w-3 text-subtle" />
              {task.tags.join(" · ")}
            </span>
          ) : null}

          {task.tags.length > 0 && formattedDue ? <span className="text-faint">·</span> : null}

          {formattedDue ? (
            <span
              className={`inline-flex items-center gap-1 ${
                task.is_overdue ? "text-danger" : "text-muted"
              }`}
            >
              {task.is_overdue ? (
                <AlertCircle className="h-3 w-3" />
              ) : (
                <Calendar className="h-3 w-3 text-subtle" />
              )}
              {formattedDue}
            </span>
          ) : null}
          {task.repeat ? <RepeatSign rule={task.repeat} locale={locale} /> : null}
        </div>

        <div
          className="hover-actions flex items-center gap-1 transition-opacity"
          onPointerDown={stopDragPropagation}
          onMouseDown={stopDragPropagation}
        >
          {onFinish || !nextCol ? null : (
            <button
              type="button"
              onClick={() => onQuickMove(task.id, nextCol.status)}
              aria-label={t("tasks.card.quickMoveLabel", {
                title: task.title,
                column: nextColLabel,
              })}
              title={t("tasks.card.quickMoveTitle", { column: nextColLabel })}
              className="coarse-pointer-only inline-flex h-8 items-center gap-1 rounded-[6px] border border-line px-2 font-mono text-[11px] text-muted hover:border-faint hover:text-fg cursor-pointer touch-manipulation"
            >
              <ArrowRight className="h-3 w-3" />
              <span>{nextColLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onDetails(task)}
            aria-label={t("details.open", { title: task.title })}
            title={t("details.label")}
            className={`inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] hover:bg-hover hover:text-fg cursor-pointer touch-manipulation ${
              task.description ? "text-fg" : "text-muted"
            }`}
          >
            <FileText className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={t("tasks.card.editLabel", { title: task.title })}
            title={t("tasks.card.editTitle")}
            className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
          >
            <Pencil className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(task.id)}
            aria-label={t("tasks.card.duplicateLabel", { title: task.title })}
            title={t("tasks.card.duplicateTitle")}
            className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
          >
            <Copy className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={t("tasks.card.deleteLabel", { title: task.title })}
            title={t("tasks.card.deleteTitle")}
            className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] text-muted hover:bg-danger-bg hover:text-danger cursor-pointer touch-manipulation"
          >
            <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
