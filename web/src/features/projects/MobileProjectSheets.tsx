import { Check, Folder, Pencil, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/ui/Button";
import { Modal } from "../../shared/ui/Modal";
import { COLUMNS, type TaskStatus } from "../tasks/types";
import { columnLabel, type Project } from "./api";

const SWATCHES = [
  "#a855f7",
  "#3b82f6",
  "#22c55e",
  "#06b6d4",
  "#eab308",
  "#f97316",
  "#ec4899",
  "#71717a",
];

const DOT_CLASS: Record<TaskStatus, string> = {
  todo: "bg-todo",
  doing: "bg-doing",
  done: "bg-done",
};

interface MobileProjectListSheetProps {
  open: boolean;
  projects: Project[];
  currentId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onEdit: (id: string) => void;
  onNew: () => void;
}

/** Bottom sheet listing projects to switch, edit, or create — matching the mobile app. */
export function MobileProjectListSheet({
  open,
  projects,
  currentId,
  onClose,
  onSelect,
  onEdit,
  onNew,
}: MobileProjectListSheetProps) {
  const { t } = useTranslation();

  return (
    <Modal open={open} title={t("projects.title")} onClose={onClose}>
      <div className="flex flex-col gap-1">
        {projects.map((item) => {
          const name = item.name || t("projects.defaultName");
          const selected = item.id === currentId;
          return (
            <div key={item.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-selected={selected}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                className={`flex min-h-12 flex-1 items-center gap-3 rounded-[8px] px-3 text-left text-sm transition-colors cursor-pointer touch-manipulation ${
                  selected ? "bg-hover font-medium text-fg" : "text-muted hover:bg-hover hover:text-fg"
                }`}
              >
                {selected ? (
                  <Check className="h-4 w-4 shrink-0 text-fg" />
                ) : (
                  <Folder className="h-4 w-4 shrink-0 text-muted" />
                )}
                <span className="truncate">{name}</span>
              </button>
              <button
                type="button"
                aria-label={`${t("projects.edit")}: ${name}`}
                onClick={() => {
                  onClose();
                  onEdit(item.id);
                }}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => {
            onClose();
            onNew();
          }}
          className="mt-1 flex min-h-12 w-full items-center gap-3 rounded-[8px] border-t border-line px-3 text-left text-sm font-medium text-fg hover:bg-hover cursor-pointer touch-manipulation"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>{t("projects.new")}</span>
        </button>
      </div>
    </Modal>
  );
}

interface MobileColumnColorsSheetProps {
  open: boolean;
  project: Project;
  initialStatus: TaskStatus;
  onClose: () => void;
  onColorChange: (status: TaskStatus, color: string | null) => void;
  onLabelChange: (status: TaskStatus, label: string | null) => Promise<void> | void;
}

/** Bottom sheet to edit column name and colors on mobile, triggered by tapping the active column tab. */
export function MobileColumnColorsSheet({
  open,
  project,
  initialStatus,
  onClose,
  onColorChange,
  onLabelChange,
}: MobileColumnColorsSheetProps) {
  const { t } = useTranslation();
  const [column, setColumn] = useState<TaskStatus>(initialStatus);
  const [draftLabel, setDraftLabel] = useState(project[`label_${initialStatus}`] ?? "");
  const [savingLabel, setSavingLabel] = useState(false);

  const savedLabel = project[`label_${column}`] ?? "";
  useEffect(() => {
    setDraftLabel(savedLabel);
  }, [column, savedLabel, open]);

  const currentColor = project[`color_${column}`];
  const activeColTitleKey =
    COLUMNS.find((col) => col.status === column)?.titleKey ?? "tasks.columns.todoTitle";
  const activeColFallback = t(activeColTitleKey);
  const activeColDisplay = columnLabel(project, column, activeColFallback);
  const normalizedDraft = draftLabel.trim();
  const labelChanged = normalizedDraft !== savedLabel.trim();

  async function handleLabelSubmit(event: FormEvent) {
    event.preventDefault();
    if (!labelChanged || savingLabel) return;
    setSavingLabel(true);
    try {
      await onLabelChange(column, normalizedDraft || null);
    } finally {
      setSavingLabel(false);
    }
  }

  return (
    <Modal open={open} title={t("projects.colors")} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div role="tablist" className="grid grid-cols-3 gap-2">
          {COLUMNS.map(({ status, titleKey }) => {
            const selected = status === column;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setColumn(status)}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-[8px] border px-2 text-sm transition-colors cursor-pointer touch-manipulation ${
                  selected
                    ? "border-fg bg-hover font-medium text-fg"
                    : "border-line text-muted hover:text-fg"
                }`}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT_CLASS[status]}`} />
                <span className="truncate">{columnLabel(project, status, t(titleKey))}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleLabelSubmit} className="flex flex-col gap-1.5">
          <label
            htmlFor="mobile-column-label"
            className="font-mono text-xs uppercase tracking-wider text-muted"
          >
            {t("projects.columnLabels")}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="mobile-column-label"
              type="text"
              value={draftLabel}
              onChange={(event) => setDraftLabel(event.target.value)}
              placeholder={activeColFallback}
              maxLength={24}
              className="h-11 min-w-0 flex-1 rounded-[8px] border border-line bg-surface px-3 text-base text-fg placeholder:text-subtle focus:border-fg focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!labelChanged || savingLabel}
              className="h-11 shrink-0"
            >
              {t("common.save")}
            </Button>
          </div>
        </form>

        <p className="font-mono text-xs uppercase tracking-wider text-muted">
          {t("projects.colorOf", { column: activeColDisplay })}
        </p>

        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((swatch) => {
            const selected = currentColor === swatch;
            return (
              <button
                key={swatch}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${activeColDisplay}: ${swatch}`}
                onClick={() => onColorChange(column, swatch)}
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 cursor-pointer touch-manipulation ${
                  selected ? "border-fg" : "border-transparent"
                }`}
              >
                <span
                  className="h-9 w-9 rounded-full"
                  style={{ backgroundColor: swatch }}
                />
              </button>
            );
          })}
        </div>

        <Button
          variant="secondary"
          disabled={currentColor === null}
          onClick={() => onColorChange(column, null)}
          className="w-full"
        >
          {t("projects.resetColor")}
        </Button>
      </div>
    </Modal>
  );
}
