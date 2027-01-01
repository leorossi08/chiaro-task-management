import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
} from "@dnd-kit/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import {
  newReach,
  OPEN_AGAIN_MS,
  OPEN_MS,
  sideAsked,
  type Reach,
} from "../../shared/lib/columnTurn";
import { Button } from "../../shared/ui/Button";
import type { Project } from "../projects/api";
import type { Task, TaskStatus } from "../tasks/types";
import { dayKey, monthWeeks, tasksByDay } from "./dates";
import { columnColors, DueCard, type DueViewProps } from "./DueCard";
import { useNow } from "./useNow";

const MAX_SHOWN = 3;
const DAY = "day:";
const SWIPE_SLOP = 12;
const SWIPE_THRESHOLD = 48;
const SWIPE_FLICK = 0.45;

const DOT: Record<TaskStatus, string> = { todo: "bg-todo", doing: "bg-doing", done: "bg-done" };

/** The cards below are also places to drop on; here only the days are. */
const daysOnly: CollisionDetection = (args) =>
  pointerWithin({
    ...args,
    droppableContainers: args.droppableContainers.filter(({ id }) => String(id).startsWith(DAY)),
  });

interface MonthViewProps extends DueViewProps {
  /** As in 2026-12-28. */
  selected: string;
  onSelect: (day: string) => void;
}

/** The due dates of every project. Dragging a task to another day changes its due date. */
export function MonthView({ selected, onSelect, ...props }: MonthViewProps) {
  const { t } = useTranslation();
  const language = getActiveLanguage();
  const now = useNow();
  const { calendar, projects, onEdit } = props;
  const selectedDate = new Date(`${selected}T00:00`);
  const [month, setMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const [dragging, setDragging] = useState<Task | null>(null);
  const [edgeSide, setEdgeSide] = useState<-1 | 0 | 1>(0);
  const [swipeDx, setSwipeDx] = useState(0);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const swipe = useRef<{ id: number; x: number; y: number; at: number; active: boolean } | null>(
    null,
  );
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );

  const days = useMemo(() => tasksByDay(calendar.tasks ?? []), [calendar.tasks]);
  const weeks = monthWeeks(month.getFullYear(), month.getMonth(), language);
  const due = days.get(selected) ?? [];
  const projectOf = (task: Task) => projects.find(({ id }) => id === task.project_id);
  const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(date);

  function choose(date: Date) {
    onSelect(dayKey(date));
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  const turn = (months: number) =>
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + months, 1));

  // Holding a dragged task near the left/right edge of the calendar turns months, like columns on the board.
  useEffect(() => {
    if (!dragging) {
      setEdgeSide(0);
      return;
    }
    const reach: Reach = newReach();
    let activeSide: -1 | 0 | 1 = 0;
    let timer = 0;

    function clearTimer() {
      if (timer) {
        window.clearTimeout(timer);
        timer = 0;
      }
    }

    function schedule(side: -1 | 1, delay: number) {
      clearTimer();
      timer = window.setTimeout(() => {
        turn(side);
        schedule(side, OPEN_AGAIN_MS);
      }, delay);
    }

    function onMove(event: globalThis.PointerEvent) {
      const rect = gridRef.current?.getBoundingClientRect();
      if (!rect) return;
      const withinVertical = event.clientY >= rect.top - 56 && event.clientY <= rect.bottom + 24;
      const nextSide = withinVertical
        ? sideAsked(event.clientX, { left: rect.left, right: rect.right }, reach)
        : 0;
      if (nextSide === activeSide) return;
      activeSide = nextSide;
      setEdgeSide(nextSide);
      clearTimer();
      if (nextSide !== 0) {
        schedule(nextSide, OPEN_MS);
      }
    }

    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      clearTimer();
      setEdgeSide(0);
    };
  }, [dragging]);

  function onGridPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" || !event.isPrimary || dragging) return;
    if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    swipe.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      active: false,
    };
  }

  function onGridPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    if (!start || event.pointerId !== start.id || dragging) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.active) {
      if (Math.hypot(dx, dy) < SWIPE_SLOP) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) {
        swipe.current = null;
        setSwipeDx(0);
        return;
      }
      start.active = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    setSwipeDx(Math.max(-96, Math.min(96, dx * 0.45)));
  }

  function onGridPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    if (!start || event.pointerId !== start.id) return;
    swipe.current = null;
    setSwipeDx(0);
    if (!start.active || event.type === "pointercancel") return;
    const dx = event.clientX - start.x;
    const velocity = Math.abs(dx) / Math.max(1, event.timeStamp - start.at);
    if (Math.abs(dx) >= SWIPE_THRESHOLD || velocity >= SWIPE_FLICK) {
      turn(dx < 0 ? 1 : -1);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={daysOnly}
      onDragStart={({ active }) => setDragging((active.data.current?.task as Task) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ over }) => {
        setDragging(null);
        if (dragging && over) {
          void calendar.reschedule(dragging, String(over.id).slice(DAY.length));
        }
      }}
    >
      <section
        aria-label={t("navigation.calendar")}
        className="thin-scrollbar flex flex-1 flex-col gap-6 pb-6 lg:min-h-0 lg:overflow-y-auto xl:flex-row xl:items-start"
      >
        <div className="min-w-0 xl:flex-1">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="mr-auto text-lg font-semibold first-letter:uppercase">
              {write(month, { month: "long", year: "numeric" })}
            </h2>
            <Button size="sm" onClick={() => choose(now)}>
              {t("navigation.today")}
            </Button>
            <Button
              size="sm"
              aria-label={t("calendar.previous")}
              onClick={() => turn(-1)}
              className={edgeSide === -1 ? "border-fg ring-1 ring-fg" : undefined}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              aria-label={t("calendar.next")}
              onClick={() => turn(1)}
              className={edgeSide === 1 ? "border-fg ring-1 ring-fg" : undefined}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div aria-hidden className="grid grid-cols-7 pb-1.5 text-center font-mono text-xs text-subtle">
            {weeks[0]?.map((date) => (
              <span key={date.getDay()}>
                {write(date, { weekday: "short" }).replace(".", "").slice(0, 3)}
              </span>
            ))}
          </div>
          <div
            ref={gridRef}
            data-month-grid="true"
            onPointerDown={onGridPointerDown}
            onPointerMove={onGridPointerMove}
            onPointerUp={onGridPointerEnd}
            onPointerCancel={onGridPointerEnd}
            style={
              swipeDx
                ? { transform: `translateX(${swipeDx}px)` }
                : { transition: "transform 160ms ease-out" }
            }
            className={`grid grid-cols-7 gap-px overflow-hidden rounded-[8px] border border-line bg-line max-sm:touch-pan-y ${
              edgeSide === -1
                ? "border-l-fg"
                : edgeSide === 1
                  ? "border-r-fg"
                  : ""
            }`}
          >
            {weeks.flat().map((date) => {
              const key = dayKey(date);
              const list = days.get(key) ?? [];
              return (
                <DayCell
                  key={key}
                  day={key}
                  number={date.getDate()}
                  label={t("calendar.day", {
                    day: write(date, { weekday: "long", day: "numeric", month: "long" }),
                    tasks: t("tasks.columns.count", {
                      count: list.length,
                      formattedCount: formatNumber(list.length, language),
                    }),
                  })}
                  today={key === dayKey(now)}
                  selected={key === selected}
                  outside={date.getMonth() !== month.getMonth()}
                  onChoose={() => choose(date)}
                >
                  <div className="flex h-1.5 justify-center gap-0.5 md:hidden">
                    {list.slice(0, MAX_SHOWN).map((task) => (
                      <Dot key={task.id} task={task} project={projectOf(task)} />
                    ))}
                  </div>
                  <div className="hidden flex-col gap-0.5 md:flex">
                    {list.slice(0, MAX_SHOWN).map((task) => (
                      <Chip key={task.id} task={task} project={projectOf(task)} onOpen={onEdit} />
                    ))}
                    {list.length > MAX_SHOWN ? (
                      <span className="px-1 font-mono text-[11px] text-subtle">
                        +{list.length - MAX_SHOWN}
                      </span>
                    ) : null}
                  </div>
                </DayCell>
              );
            })}
          </div>
        </div>

        <section
          aria-label={t("calendar.chosenDay")}
          className="flex w-full flex-col gap-3 xl:w-80 xl:shrink-0"
        >
          <h3 className="font-medium first-letter:uppercase">
            {write(selectedDate, { weekday: "long", day: "numeric", month: "long" })}
          </h3>
          {due.length === 0 ? (
            <p className="text-sm text-muted">{t("calendar.empty")}</p>
          ) : (
            due.map((task) => <DueCard key={task.id} {...props} task={task} />)
          )}
        </section>
      </section>

      <DragOverlay dropAnimation={null}>
        {dragging ? (
          <div className="flex w-fit max-w-48 cursor-grabbing items-center gap-1.5 rounded-[6px] border border-fg bg-surface px-2 py-1 text-xs text-fg">
            <Dot task={dragging} project={projectOf(dragging)} />
            <span className="truncate">{dragging.title}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

interface DayCellProps {
  day: string;
  number: number;
  label: string;
  today: boolean;
  selected: boolean;
  /** A day of the month before or after. */
  outside: boolean;
  onChoose: () => void;
  children: ReactNode;
}

function DayCell(props: DayCellProps) {
  const { day, number, label, today, selected, outside, onChoose, children } = props;
  const { setNodeRef, isOver } = useDroppable({ id: `${DAY}${day}` });
  return (
    <div
      ref={setNodeRef}
      data-testid={`day-${day}`}
      className={`relative flex min-h-13 min-w-0 flex-col gap-1 p-1 md:min-h-28 ${
        isOver ? "bg-hover" : outside ? "bg-sunken" : "bg-bg"
      }`}
    >
      {/* Covers the cell, under the tasks, so that the whole day can be clicked. */}
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        aria-current={today ? "date" : undefined}
        onClick={onChoose}
        className={`absolute inset-0 cursor-pointer border touch-manipulation focus-visible:-outline-offset-2 ${
          selected || isOver ? "border-fg" : "border-transparent hover:border-line-strong"
        }`}
      />
      <span
        aria-hidden
        className={`pointer-events-none mx-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm md:mx-0 md:self-start md:text-xs ${
          today ? "bg-fg font-medium text-bg" : outside ? "text-faint" : "text-fg"
        }`}
      >
        {number}
      </span>
      <div className="pointer-events-none relative">{children}</div>
    </div>
  );
}

function Dot({ task, project }: { task: Task; project: Project | undefined }) {
  return (
    <span
      style={columnColors(project)}
      className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[task.status]}`}
    />
  );
}

interface ChipProps {
  task: Task;
  project: Project | undefined;
  onOpen: (task: Task) => void;
}

function Chip({ task, project, onOpen }: ChipProps) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `chip:${task.id}`,
    data: { task },
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      data-testid="calendar-chip"
      title={task.title}
      onClick={() => onOpen(task)}
      className={`pointer-events-auto flex w-full min-w-0 cursor-grab items-center gap-1.5 rounded-[4px] px-1 py-0.5 text-left text-xs hover:bg-hover ${
        isDragging ? "opacity-40" : ""
      } ${
        task.status === "done"
          ? "text-subtle line-through"
          : task.is_overdue
            ? "text-danger"
            : "text-fg"
      }`}
      {...listeners}
    >
      <Dot task={task} project={project} />
      <span className="truncate">{task.title}</span>
    </button>
  );
}
