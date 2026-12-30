import { Pencil } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Modal } from "../../shared/ui/Modal";
import { NotesField } from "../notes/NotesField";
import { toggleChecklistItem } from "./checklist";
import { MarkdownEditor } from "./MarkdownEditor";
import type { Task } from "./types";

// Loaded on first use, to keep the initial download small.
const Markdown = lazy(() => import("./Markdown"));

interface DetailsModalProps {
  task: Task | null;
  onClose: () => void;
  /** `quiet` saves without the "task updated" notice. */
  onSave: (taskId: string, description: string, quiet?: boolean) => Promise<void>;
}

export function DetailsModal({ task, onClose, onSave }: DetailsModalProps) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Saves of ticked boxes go one after the other, so the last one wins. */
  const queue = useRef(Promise.resolve());
  /** The text on screen, ahead of React, for two quick ticks. */
  const shown = useRef("");
  shown.current = saved;

  useEffect(() => {
    if (!task) return;
    setSaved(task.description);
    setDraft(task.description);
    setEditing(!task.description);
    setError(null);
  }, [task]);

  function close() {
    if (editing && draft !== saved && !window.confirm(t("details.discard"))) return;
    onClose();
  }

  function toggle(offset: number) {
    if (!task) return;
    const taskId = task.id;
    const before = shown.current;
    const next = toggleChecklistItem(before, offset);
    shown.current = next;
    setSaved(next);
    setDraft(next);
    setError(null);
    queue.current = queue.current
      .then(() => onSave(taskId, next, true))
      .catch((err: unknown) => {
        // What was not saved must not look ticked.
        setSaved(before);
        setDraft(before);
        setError(translateApiError(err, t));
      });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!task) return;
    setBusy(true);
    setError(null);
    try {
      await queue.current;
      await onSave(task.id, draft);
      const next = draft.trim();
      setSaved(next);
      setDraft(next);
      setEditing(!next);
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  }

  const notes = task ? <NotesField key={task.id} taskId={task.id} /> : null;
  return (
    <Modal open={task !== null} title={task?.title ?? ""} onClose={close}>
      {editing ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <MarkdownEditor
            id="task-details"
            label={t("details.label")}
            rows={12}
            value={draft}
            onChange={setDraft}
            placeholder={t("details.placeholder")}
            autoFocus
          />
          {notes}
          {error ? <p className="text-xs text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button size="sm" onClick={close}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              {busy ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <div data-testid="details-preview">
            <Suspense fallback={<p className="text-sm text-muted">{t("common.loading")}</p>}>
              <Markdown source={saved} onToggle={toggle} />
            </Suspense>
          </div>
          {notes}
          {error ? <p className="text-xs text-danger">{error}</p> : null}
          <div className="flex justify-end border-t border-line pt-4">
            <Button size="sm" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              {t("details.edit")}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
