import { ListChecks } from "lucide-react";
import { useTranslation } from "react-i18next";
import { checklistProgress } from "../../shared/lib/checklist";

/** How far the checklist of a task is. Nothing when it has none. */
export function ChecklistProgress({ description }: { description: string }) {
  const { t } = useTranslation();
  const { done, total } = checklistProgress(description);
  if (!total) return null;
  return (
    <div className="mt-2.5 flex items-center gap-2 font-mono text-xs text-muted">
      <ListChecks className="h-3 w-3 shrink-0 text-subtle" aria-hidden />
      <div
        role="progressbar"
        aria-label={t("tasks.card.checklist")}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-1 flex-1 overflow-hidden rounded-full bg-hover"
      >
        <div
          className={`h-full rounded-full transition-[width] ${done === total ? "bg-done" : "bg-muted"}`}
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <span className={done === total ? "text-done" : ""}>
        {done}/{total}
      </span>
    </div>
  );
}
