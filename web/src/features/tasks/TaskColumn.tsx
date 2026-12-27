import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Button } from "../../shared/ui/Button";
import { TaskCard } from "./TaskCard";
import type { Task, TaskStatus } from "./types";
import type { ColumnState } from "./useTasks";

interface TaskColumnProps {
  status: TaskStatus;
  label: string;
  column: ColumnState;
  onAddClick: (status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onDuplicate: (taskId: string) => void;
  onDelete: (task: Task) => void;
  onQuickMove: (taskId: string, nextStatus: TaskStatus) => void;
  onLoadMore: (status: TaskStatus) => void;
}

export function TaskColumn({
  status,
  label,
  column,
  onAddClick,
  onEdit,
  onDuplicate,
  onDelete,
  onQuickMove,
  onLoadMore,
}: TaskColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { status },
  });

  return (
    <section
      ref={setNodeRef}
      data-testid={`column-${status}`}
      data-status={status}
      aria-label={label}
      className={`flex w-full shrink-0 snap-center flex-col rounded-[8px] transition-colors sm:w-[330px] sm:snap-start md:w-[350px] lg:h-full lg:min-h-0 lg:w-auto lg:shrink ${
        isOver ? "bg-[#080808] ring-1 ring-[#3f3f46]" : ""
      }`}
    >
      <div className="mb-3 flex shrink-0 items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="font-mono text-xs font-medium uppercase tracking-widest text-[#a1a1aa]">
            {label}
          </h2>
          <span className="font-mono text-xs text-[#52525b]">{column.total}</span>
        </div>
        <button
          type="button"
          onClick={() => onAddClick(status)}
          aria-label={`Nova tarefa em ${label}`}
          className="inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-[6px] text-[#71717a] hover:bg-[#0a0a0a] hover:text-[#fafafa] cursor-pointer touch-manipulation"
        >
          <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1 thin-scrollbar">
        <SortableContext
          items={column.items.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col gap-3">
            {column.items.length === 0 ? (
              <div className="flex h-28 items-center justify-center rounded-[8px] border border-dashed border-[#262626] text-xs text-[#52525b]">
                Sem tarefas
              </div>
            ) : (
              column.items.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onEdit={onEdit}
                  onDuplicate={onDuplicate}
                  onDelete={onDelete}
                  onQuickMove={onQuickMove}
                />
              ))
            )}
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
              {column.loadingMore ? "Carregando..." : "Carregar mais"}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
