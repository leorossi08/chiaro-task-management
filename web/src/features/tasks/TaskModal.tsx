import { X } from "lucide-react";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "../../shared/lib/dates";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { Textarea } from "../../shared/ui/Textarea";
import { COLUMNS, type Task, type TaskStatus } from "./types";

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  due_at: string | null;
  clear_due_at: boolean;
  tags: string[];
}

interface TaskModalProps {
  open: boolean;
  initialStatus: TaskStatus;
  task: Task | null;
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => Promise<void>;
}

export function TaskModal({ open, initialStatus, task, onClose, onSubmit }: TaskModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [dueLocal, setDueLocal] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setStatus(task.status);
      setDueLocal(toDateTimeLocalValue(task.due_at));
      setTags(task.tags);
    } else {
      setTitle("");
      setDescription("");
      setStatus(initialStatus);
      setDueLocal("");
      setTags([]);
    }
    setTagInput("");
    setError(null);
  }, [open, task, initialStatus]);

  function addTagFromInput() {
    const cleaned = tagInput.trim().toLowerCase();
    if (!cleaned) return;
    if (tags.length >= 10) {
      setError(t("tasks.form.maxTagsError"));
      return;
    }
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput("");
  }

  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTagFromInput();
    } else if (event.key === "Backspace" && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    const pendingTag = tagInput.trim().toLowerCase();
    const finalTags =
      pendingTag && !tags.includes(pendingTag) ? [...tags, pendingTag] : tags;

    const dueIso = fromDateTimeLocalValue(dueLocal);
    const clearDue = Boolean(task?.due_at && !dueIso);

    try {
      await onSubmit({
        title,
        description,
        status,
        due_at: dueIso,
        clear_due_at: clearDue,
        tags: finalTags,
      });
      onClose();
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={task ? t("tasks.edit.title") : t("tasks.create.title")}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="task-title"
          label={t("tasks.form.titleLabel")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("tasks.form.titlePlaceholder")}
          required
          maxLength={160}
          autoFocus
        />

        <Textarea
          id="task-description"
          label={t("tasks.form.descriptionLabel")}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("tasks.form.descriptionPlaceholder")}
          maxLength={2000}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="task-status"
              className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]"
            >
              {t("tasks.form.columnLabel")}
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="h-11 sm:h-9 rounded-[8px] border border-[#262626] bg-[#0a0a0a] px-3 text-base sm:text-sm text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
            >
              {COLUMNS.map((col) => (
                <option key={col.status} value={col.status}>
                  {t(col.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <Input
            id="task-due"
            label={t("tasks.form.dueLabel")}
            type="datetime-local"
            value={dueLocal}
            onChange={(e) => setDueLocal(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="task-tags"
            className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]"
          >
            {t("tasks.form.tagsLabel")}
          </label>
          <div className="flex min-h-11 sm:min-h-9 flex-wrap items-center gap-1.5 rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-2 focus-within:border-[#fafafa]">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[#262626] bg-black px-2 py-0.5 font-mono text-xs text-[#fafafa]"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}
                  aria-label={t("tasks.form.removeTagLabel", { tag })}
                  className="inline-flex h-5 w-5 items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <input
              id="task-tags"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTagFromInput}
              placeholder={
                tags.length === 0
                  ? t("tasks.form.tagsPlaceholderEmpty")
                  : t("tasks.form.tagsPlaceholderMore")
              }
              className="min-w-[120px] flex-1 bg-transparent px-1 text-base sm:text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none"
            />
          </div>
        </div>

        {error ? <p className="text-xs text-[#f87171]">{error}</p> : null}

        <div className="mt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-[#262626] pt-4">
          <Button variant="secondary" size="sm" onClick={onClose} className="w-full sm:w-auto">
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={saving}
            className="w-full sm:w-auto"
          >
            {saving
              ? t("common.saving")
              : task
                ? t("tasks.edit.submit")
                : t("tasks.create.submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
