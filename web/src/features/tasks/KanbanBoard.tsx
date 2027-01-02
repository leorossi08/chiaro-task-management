import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { columnLabel, type Project } from "../projects/api";
import { useDragHint } from "./DragHint";
import { oneColumn } from "./oneColumn";
import { TaskCardOverlay } from "./TaskCard";
import { TaskColumn } from "./TaskColumn";
import { COLUMNS, type Task, type TaskStatus } from "./types";
import { useColumnTurn } from "./useColumnTurn";
import type { ColumnState } from "./useTasks";

const OPENING_COLOR: Record<TaskStatus, string> = {
  todo: "bg-todo",
  doing: "bg-doing",
  done: "bg-done",
};

const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

type Place = { status: TaskStatus; position: number };

/** The API puts a task sent past the end after the last card of the column. */
export const COLUMN_END = Number.MAX_SAFE_INTEGER;

/**
 * Where a dropped card goes. With a filter or another order, a place on screen is not a place
 * in the column, so the card can only go to the end of another column.
 */
export function dropPlace(target: Place, from: TaskStatus, reorderable: boolean): Place | null {
  if (reorderable) return target;
  return target.status === from ? null : { status: target.status, position: COLUMN_END };
}

interface KanbanBoardProps {
  project: Project | null;
  /** False while a filter or another order shows only part of each column. */
  reorderable: boolean;
  columns: Record<TaskStatus, ColumnState>;
  activeColumn: TaskStatus;
  onActiveColumnChange: (status: TaskStatus) => void;
  onOpenMobileColors: () => void;
  onColorChange: (status: TaskStatus, color: string | null) => void;
  onMoveTask: (taskId: string, status: TaskStatus, position: number) => void;
  onAddClick: (status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDetails: (task: Task) => void;
  onDuplicate: (taskId: string) => void;
  onDelete: (task: Task) => void;
  onLoadMore: (status: TaskStatus) => void;
}

export function KanbanBoard({
  project,
  reorderable,
  columns,
  activeColumn,
  onActiveColumnChange,
  onOpenMobileColors,
  onColorChange,
  onMoveTask,
  onAddClick,
  onEdit,
  onDetails,
  onDuplicate,
  onDelete,
  onLoadMore,
}: KanbanBoardProps) {
  const { t, i18n } = useTranslation();
  const locale =
    i18n.language === "pt-BR" || i18n.language === "en-US"
      ? i18n.language
      : getActiveLanguage();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragHint = useDragHint();
  const [draggingTask, setDraggingTask] = useState<Task | null>(null);
  /** Or by the mouse, but not by the keyboard. */
  const [draggedByFinger, setDraggedByFinger] = useState(false);
  /** The open place for the dragged card in another column. */
  const [slot, setSlot] = useState<{ status: TaskStatus; index: number } | null>(null);
  const [draggedHeight, setDraggedHeight] = useState(0);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);
  /** Follows the turns at once, while `activeColumn` waits for the scroll. */
  const [openColumn, setOpenColumn] = useState<TaskStatus>("todo");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const resolveDropTarget = useCallback(
    (overId: string): { status: TaskStatus; position: number } | null => {
      if (overId.startsWith("column:")) {
        const status = overId.replace("column:", "") as TaskStatus;
        return { status, position: columns[status].items.length };
      }
      for (const col of COLUMNS) {
        const index = columns[col.status].items.findIndex((item) => item.id === overId);
        if (index !== -1) {
          return { status: col.status, position: index };
        }
      }
      return null;
    },
    [columns],
  );

  const selectMobileColumn = useCallback(
    (status: TaskStatus) => {
      onActiveColumnChange(status);
      const container = scrollerRef.current;
      if (!container) return;
      const index = COLUMNS.findIndex((col) => col.status === status);
      if (index < 0) return;
      container.scrollTo({
        left: index * container.clientWidth,
        behavior: "smooth",
      });
    },
    [onActiveColumnChange],
  );

  const handleBoardScroll = useCallback(() => {
    const container = scrollerRef.current;
    if (!container || container.clientWidth === 0) return;
    if (window.innerWidth >= 640) return;
    const index = Math.round(container.scrollLeft / container.clientWidth);
    const col = COLUMNS[index];
    if (col && col.status !== activeColumn) {
      onActiveColumnChange(col.status);
    }
  }, [activeColumn, onActiveColumnChange]);

  const oneAtATime = draggingTask !== null && draggedByFinger && oneColumn();
  const opening = useColumnTurn({
    dragging: oneAtATime,
    shown: openColumn,
    onOpen: (status) => {
      setOpenColumn(status);
      selectMobileColumn(status);
    },
  });

  // The other columns are beside the screen, and a card near the side is close to them too.
  const collisionDetection: CollisionDetection = (args) =>
    boardCollisionDetection(
      oneAtATime
        ? {
            ...args,
            droppableContainers: args.droppableContainers.filter(
              ({ data }) => data.current?.status === openColumn,
            ),
          }
        : args,
    );

  /** On a phone only one column is on screen. */
  const hintStatus = !dragHint.visible
    ? null
    : oneColumn()
      ? activeColumn
      : COLUMNS.find((col) => columns[col.status].items.length > 0)?.status;

  function handleDragStart(event: DragStartEvent) {
    dragHint.dismiss();
    setDraggedByFinger(!(event.activatorEvent instanceof KeyboardEvent));
    const activeId = String(event.active.id);
    for (const col of COLUMNS) {
      const found = columns[col.status].items.find((item) => item.id === activeId);
      if (found) {
        setDraggingTask(found);
        setOpenColumn(col.status);
        setOverColumn(col.status);
        const card = document.querySelector<HTMLElement>(`[data-task-id="${activeId}"]`);
        setDraggedHeight(card?.offsetHeight ?? 0);
        return;
      }
    }
  }

  function handleDragOver(event: DragOverEvent) {
    if (!event.over) {
      setSlot(null);
      setOverColumn(null);
      return;
    }
    const resolved = resolveDropTarget(String(event.over.id));
    setOverColumn(resolved ? resolved.status : null);
    if (!resolved || resolved.status === draggingTask?.status) {
      setSlot(null);
      return;
    }
    // Without its order, a column only opens a place at the end of what is on screen.
    const index = reorderable ? resolved.position : columns[resolved.status].items.length;
    setSlot({ status: resolved.status, index });
  }

  function handleDragCancel() {
    setSlot(null);
    setDraggingTask(null);
    setOverColumn(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const from = draggingTask?.status;
    setSlot(null);
    setDraggingTask(null);
    setOverColumn(null);
    if (!over || active.id === over.id || !from) return;

    const resolved = resolveDropTarget(String(over.id));
    const place = resolved && dropPlace(resolved, from, reorderable);
    if (!place) return;
    onMoveTask(String(active.id), place.status, place.position);
  }

  return (
    <>
      <div
        role="tablist"
        aria-label={t("tasks.columns.tablistLabel")}
        className="grid shrink-0 grid-cols-3 gap-1 rounded-[10px] border border-line bg-surface p-1 sm:hidden"
      >
        {COLUMNS.map((col) => {
          const selected = activeColumn === col.status;
          return (
            <button
              key={col.status}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                if (selected && project) {
                  onOpenMobileColors();
                } else {
                  selectMobileColumn(col.status);
                }
              }}
              className={`flex min-h-11 items-center justify-center gap-1 rounded-[7px] px-1 py-1 font-mono text-[11px] uppercase leading-tight tracking-normal transition-colors cursor-pointer touch-manipulation ${
                selected
                  ? "bg-fg font-medium text-bg"
                  : opening?.status === col.status
                    ? "bg-line-strong text-fg"
                    : "text-muted hover:text-fg"
              }`}
            >
              <span
                className={`shrink-0 rounded-full ${OPENING_COLOR[col.status]} ${
                  selected ? "h-2.5 w-2.5" : "h-2 w-2"
                }`}
              />
              {/* Names typed by the person wrap onto a second line instead of being cut. */}
              <span className="line-clamp-2 min-w-0 break-words">
                {columnLabel(project, col.status, t(col.labelKey))}
              </span>
              <span className={selected ? "text-bg/70" : "text-faint"}>
                {formatNumber(columns[col.status].total, locale)}
              </span>
            </button>
          );
        })}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        autoScroll={{
          // The columns turn one at a time, after a wait.
          canScroll: (element) => !(oneAtATime && element === scrollerRef.current),
        }}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragCancel={handleDragCancel}
        onDragEnd={handleDragEnd}
      >
        <div
          ref={scrollerRef}
          onScroll={handleBoardScroll}
          data-testid="board-columns"
          className="flex flex-1 snap-x snap-mandatory gap-4 overflow-x-auto pb-2 no-scrollbar lg:min-h-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:pb-0 xl:gap-7"
        >
          {COLUMNS.map((col) => (
            <TaskColumn
              key={col.status}
              status={col.status}
              label={columnLabel(project, col.status, t(col.labelKey))}
              column={columns[col.status]}
              color={project?.[`color_${col.status}`] ?? null}
              onColorChange={onColorChange}
              room={
                oneAtATime
                  ? {
                      height: draggedHeight,
                      index: slot?.status === col.status ? slot.index : null,
                    }
                  : undefined
              }
              isDropTarget={Boolean(draggingTask && overColumn === col.status)}
              onAddClick={onAddClick}
              onEdit={onEdit}
              onDetails={onDetails}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onLoadMore={onLoadMore}
              onDismissHint={
                col.status === hintStatus && !draggingTask ? dragHint.dismiss : undefined
              }
            />
          ))}
        </div>

        {opening ? (
          <div
            key={opening.status}
            aria-hidden="true"
            data-testid="column-opening"
            style={{ animationDuration: `${opening.wait}ms` }}
            className={`column-opening pointer-events-none fixed inset-y-1/4 z-50 w-1.5 rounded-full ${OPENING_COLOR[opening.status]} ${
              opening.side === "right" ? "right-1" : "left-1"
            }`}
          />
        ) : null}

        <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
          {draggingTask ? <TaskCardOverlay task={draggingTask} /> : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}
