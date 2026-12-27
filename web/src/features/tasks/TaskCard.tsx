import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertCircle, Calendar, Copy, GripVertical, Pencil, Tag, Trash2 } from "lucide-react";
import { formatDueDate } from "../../shared/lib/dates";
import type { Task } from "./types";

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onDuplicate: (taskId: string) => void;
  onDelete: (task: Task) => void;
}

export function TaskCard({ task, onEdit, onDuplicate, onDelete }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status, task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const formattedDue = formatDueDate(task.due_at);

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid="task-card"
      className={`group rounded-[8px] border bg-[#0a0a0a] p-4 transition-colors ${
        task.is_overdue
          ? "border-[#7f1d1d] hover:border-[#ef4444]"
          : "border-[#262626] hover:border-[#3f3f46]"
      } ${isDragging ? "opacity-50" : "opacity-100"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="flex-1 text-left text-sm font-medium leading-snug text-[#fafafa] hover:underline underline-offset-4 cursor-pointer"
        >
          {task.title}
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={`Arrastar ${task.title}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#71717a] hover:text-[#fafafa] cursor-grab active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {task.description ? (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#a1a1aa]">
          {task.description}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#a1a1aa]">
          {task.tags.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Tag className="h-3 w-3 text-[#71717a]" />
              {task.tags.join(" · ")}
            </span>
          ) : null}

          {task.tags.length > 0 && formattedDue ? <span className="text-[#52525b]">·</span> : null}

          {formattedDue ? (
            <span
              className={`inline-flex items-center gap-1 ${
                task.is_overdue ? "text-[#f87171]" : "text-[#a1a1aa]"
              }`}
            >
              {task.is_overdue ? (
                <AlertCircle className="h-3 w-3" />
              ) : (
                <Calendar className="h-3 w-3 text-[#71717a]" />
              )}
              {formattedDue}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={`Editar ${task.title}`}
            title="Editar"
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#a1a1aa] hover:bg-[#141414] hover:text-[#fafafa] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(task.id)}
            aria-label={`Duplicar ${task.title}`}
            title="Duplicar"
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#a1a1aa] hover:bg-[#141414] hover:text-[#fafafa] cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={`Excluir ${task.title}`}
            title="Mover para a lixeira"
            className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[#a1a1aa] hover:bg-[#1f0a0a] hover:text-[#f87171] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
