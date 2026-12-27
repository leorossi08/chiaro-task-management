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
      aria-label={label}
      className={`flex min-h-[260px] flex-col rounded-[8px] transition-colors ${
        isOver ? "bg-[#080808] ring-1 ring-[#3f3f46]" : ""
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-0.5">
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
          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717a] hover:bg-[#0a0a0a] hover:text-[#fafafa] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <SortableContext
        items={column.items.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-3">
          {column.items.length === 0 ? (
            <div className="flex h-24 items-center justify-center rounded-[8px] border border-dashed border-[#262626] text-xs text-[#52525b]">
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
              />
            ))
          )}
        </div>
      </SortableContext>

      {column.hasMore ? (
        <div className="mt-3">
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
    </section>
  );
}
