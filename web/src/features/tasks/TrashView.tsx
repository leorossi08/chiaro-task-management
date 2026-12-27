import { RotateCcw, Trash2 } from "lucide-react";
import { formatDueDate } from "../../shared/lib/dates";
import { Button } from "../../shared/ui/Button";
import type { Task } from "./types";

interface TrashViewProps {
  items: Task[];
  onRestore: (taskId: string) => void;
  onPurge: (taskId: string) => void;
}

export function TrashView({ items, onRestore, onPurge }: TrashViewProps) {
  return (
    <section
      aria-label="Lixeira"
      className="flex flex-1 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto thin-scrollbar"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-mono text-xs uppercase tracking-widest text-[#a1a1aa]">LIXEIRA</h2>
          <p className="mt-1 text-xs text-[#71717a]">
            Restaure tarefas excluídas ou remova-as definitivamente.
          </p>
        </div>
        <span className="font-mono text-xs text-[#52525b]">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-[8px] border border-dashed border-[#262626] text-sm text-[#71717a]">
          A lixeira está vazia.
        </div>
      ) : (
        <div className="flex flex-col gap-3 pb-6">
          {items.map((task) => {
            const due = formatDueDate(task.due_at);
            return (
              <div
                key={task.id}
                data-testid="trash-item"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#fafafa]">{task.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#a1a1aa]">
                    {task.tags.length > 0 ? <span>{task.tags.join(" · ")}</span> : null}
                    {due ? <span>{due}</span> : null}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onRestore(task.id)}
                    className="flex-1 sm:flex-none"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onPurge(task.id)}
                    className="flex-1 sm:flex-none"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir de vez
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
