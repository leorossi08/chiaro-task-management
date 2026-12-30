import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { Button } from "../../shared/ui/Button";
import { ColumnColorPicker } from "../projects/ColumnColorPicker";
import { DragHint } from "./DragHint";
import { TaskCard } from "./TaskCard";
import type { Task, TaskStatus } from "./types";
import type { ColumnState } from "./useTasks";

interface TaskColumnProps {
  status: TaskStatus;
  label: string;
  column: ColumnState;
  color: string | null;
  isDropTarget?: boolean;
  /** While a card is dragged on a phone: its height, and its place if it lands here. */
  room?: { height: number; index: number | null };
  onColorChange: (status: TaskStatus, color: string | null) => void;
  onAddClick: (status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDetails: (task: Task) => void;
  onDuplicate: (taskId: string) => void;
  onDelete: (task: Task) => void;
  onLoadMore: (status: TaskStatus) => void;
  /** Teaches dragging beside the first card. */
  onDismissHint?: () => void;
}

/** The space between cards, `gap-3`. */
const GAP = 12;

/** The open place for the dragged card. It takes no space: the cards below move away. */
function DropSlot({ height }: { height: number }) {
  return (
    <div aria-hidden="true" data-testid="drop-slot" className="relative -mb-3 h-0">
      <div
        className="drop-slot absolute inset-x-0 top-0 rounded-[8px] border border-dashed border-line-strong bg-hover"
        style={{ height }}
      />
    </div>
  );
}

export function TaskColumn({
  status,
  label,
  column,
  color,
  isDropTarget = false,
  room,
  onColorChange,
  onAddClick,
  onEdit,
  onDetails,
  onDuplicate,
  onDelete,
  onLoadMore,
  onDismissHint,
}: TaskColumnProps) {
  const { t, i18n } = useTranslation();
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US" ? i18n.language : getActiveLanguage();

  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { status },
  });

  const formattedTotal = formatNumber(column.total, locale);
  const slot = <DropSlot height={room?.height ?? 0} />;
  const slotAt = room?.index ?? null;
  const highlighted = isOver || isDropTarget;

  return (
    <section
      ref={setNodeRef}
      data-testid={`column-${status}`}
      data-status={status}
      aria-label={label}
      className={`flex w-full shrink-0 snap-center flex-col rounded-[8px] transition-colors sm:w-[330px] sm:snap-start md:w-[350px] lg:h-full lg:min-h-0 lg:w-auto lg:shrink ${
        highlighted ? "bg-sunken ring-1 ring-inset ring-faint" : ""
      }`}
    >
      <div className="mb-3 hidden shrink-0 items-center justify-between px-0.5 sm:flex">
        <div className="flex items-center gap-2">
          <ColumnColorPicker
            status={status}
            label={label}
            color={color}
            onChange={(next) => onColorChange(status, next)}
          />
          <h2 className="font-mono text-xs font-medium uppercase tracking-widest text-muted">
            {label}
          </h2>
          <span
            className="font-mono text-xs text-faint"
            aria-label={t("tasks.columns.count", {
              count: column.total,
              formattedCount: formattedTotal,
            })}
          >
            {formattedTotal}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddClick(status)}
          aria-label={t("tasks.columns.addInColumn", { column: label })}
          className="inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] text-subtle hover:bg-surface hover:text-fg cursor-pointer touch-manipulation"
        >
          <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1 thin-scrollbar">
        <SortableContext
          items={column.items.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          <div
            className="flex flex-1 flex-col gap-3"
            // So that the cards that move away still fit.
            style={room && { paddingBottom: room.height + GAP }}
          >
            {column.items.length === 0 ? (
              <div
                className={`flex h-28 items-center justify-center rounded-[8px] border border-dashed text-xs transition-colors ${
                  highlighted ? "border-faint bg-surface text-muted" : "border-line text-faint"
                }`}
              >
                {t("tasks.columns.empty")}
              </div>
            ) : (
              column.items.map((task, index) => (
                <Fragment key={task.id}>
                  {index === slotAt ? slot : null}
                  <div className="relative">
                    <TaskCard
                      task={task}
                      shift={room && (slotAt !== null && index >= slotAt ? room.height + GAP : 0)}
                      onEdit={onEdit}
                      onDetails={onDetails}
                      onDuplicate={onDuplicate}
                      onDelete={onDelete}
                    />
                    {index === 0 && onDismissHint ? <DragHint onDismiss={onDismissHint} /> : null}
                  </div>
                </Fragment>
              ))
            )}
            {slotAt !== null && slotAt > 0 && slotAt >= column.items.length ? slot : null}
          </div>
        </SortableContext>

        {column.hasMore ? (
          <div className="pt-1 pb-2">
            <Button
              variant="secondary"
              size="sm"
              className="w-full font-mono text-xs"
              disabled={column.loadingMore}
              onClick={() => onLoadMore(status)}
            >
              {column.loadingMore ? t("common.loading") : t("tasks.columns.loadMore")}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
