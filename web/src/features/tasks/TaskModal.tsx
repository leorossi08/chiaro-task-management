import { CalendarPlus, Download, X } from "lucide-react";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { formatDueDate } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { downloadCalendarIcs } from "../../shared/lib/calendarIcs";
import { googleCalendarUrl } from "../../shared/lib/googleCalendar";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "../../shared/lib/dates";
import { hasTime } from "../../shared/lib/dueTime";
import { parseTask } from "../../shared/lib/parseTask";
import { readRepeat, writeRepeat, type RepeatChoice } from "../../shared/lib/repeat";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { isTouchPrimary } from "../../shared/lib/pointer";
import { Modal } from "../../shared/ui/Modal";
import { TimePicker } from "../../shared/ui/TimePicker";
import { columnLabel, type Project } from "../projects/api";
import { MarkdownEditor } from "./MarkdownEditor";
import { ReminderField } from "./ReminderField";
import { RepeatField } from "./RepeatField";
import { COLUMNS, type Task, type TaskStatus } from "./types";

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  due_at: string | null;
  clear_due_at: boolean;
  tags: string[];
  repeat: string | null;
  reminders: number[] | null;
  /** Only sent when creating a task. */
  project_id?: string;
}

/** A date without a time means the end of that day. */
const END_OF_DAY = "23:59";

interface TaskModalProps {
  open: boolean;
  initialStatus: TaskStatus;
  /** The due date of a new task, as in 2026-12-28. */
  initialDay?: string;
  task: Task | null;
  projects: Project[];
  currentProjectId: string | null;
  usualReminders: number[];
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => Promise<void>;
}

export function TaskModal({
  open,
  initialStatus,
  initialDay = "",
  task,
  projects,
  currentProjectId,
  usualReminders,
  onClose,
  onSubmit,
}: TaskModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [repeat, setRepeat] = useState<RepeatChoice>(() => readRepeat(null));
  const [reminders, setReminders] = useState<number[] | null>(null);
  const [projectId, setProjectId] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [readsTitle, setReadsTitle] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setRepeat(readRepeat(task.repeat));
      setReminders(task.reminders);
      setStatus(task.status);
      const [date = "", time = ""] = toDateTimeLocalValue(task.due_at).split("T");
      setDueDate(date);
      setDueTime(time);
      setTags(task.tags);
    } else {
      setTitle("");
      setDescription("");
      setRepeat(readRepeat(null));
      setReminders(null);
      setStatus(initialStatus);
      setDueDate(initialDay);
      setDueTime("");
      setProjectId(currentProjectId ?? "");
      setTags([]);
    }
    setTagInput("");
    setReadsTitle(!task);
    setError(null);
  }, [open, task, initialStatus, initialDay, currentProjectId]);

  /** A due date written in the title of a new task. One chosen in the field below wins. */
  const read =
    open && readsTitle && !dueDate ? parseTask(title, getActiveLanguage(), new Date()) : null;
  const finalTitle = read?.title ?? title.trim();
  // Follows what is on the form, so it also works before the task is saved.
  const dueIso =
    read?.due.toISOString() ??
    (dueDate ? fromDateTimeLocalValue(`${dueDate}T${dueTime || END_OF_DAY}`) : null);

  function chooseHour(hour: string) {
    // The date may still be only in the title. From here on the fields keep it.
    setTitle(finalTitle);
    setDueDate(toDateTimeLocalValue(dueIso).split("T")[0] ?? "");
    setDueTime(hour);
  }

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

    const rule = writeRepeat(repeat, dueIso, task?.repeat);
    // A task moved on the calendar is out of its rule. Saving anything else must not change it.
    const sameRule =
      task?.repeat &&
      dueDate + dueTime === toDateTimeLocalValue(task.due_at).replace("T", "") &&
      repeat.kind === "monthly" &&
      readRepeat(task.repeat).kind === "monthly";
    const clearDue = Boolean(task?.due_at && !dueIso);

    try {
      await onSubmit({
        title: finalTitle,
        description,
        status,
        due_at: dueIso,
        clear_due_at: clearDue,
        tags: finalTags,
        repeat: sameRule ? task.repeat : rule,
        reminders,
        project_id: task ? undefined : projectId || undefined,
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
          placeholder={t(task ? "tasks.form.titlePlaceholder" : "tasks.form.titleExample")}
          required
          maxLength={160}
          // Who opens a task to change its column or date must not get the keyboard.
          autoFocus={!task || !isTouchPrimary()}
        />

        {read ? (
          <p
            role="status"
            className="-mt-2 inline-flex items-center gap-1 self-start rounded-[6px] border border-line bg-surface py-0.5 pr-1 pl-2 text-xs text-fg"
          >
            {t("tasks.form.readDue", {
              when: formatDueDate(read.due.toISOString(), getActiveLanguage()) ?? "",
            })}
            <button
              type="button"
              onClick={() => setReadsTitle(false)}
              aria-label={t("tasks.form.ignoreDue")}
              title={t("tasks.form.ignoreDue")}
              className="inline-flex h-8 w-8 sm:h-6 sm:w-6 items-center justify-center text-muted hover:text-fg cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </p>
        ) : null}

        <MarkdownEditor
          id="task-description"
          label={t("tasks.form.descriptionLabel")}
          rows={3}
          value={description}
          onChange={setDescription}
          placeholder={t("tasks.form.descriptionPlaceholder")}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="task-status"
              className="font-mono text-xs uppercase tracking-wider text-muted"
            >
              {t("tasks.form.columnLabel")}
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="h-11 sm:h-9 rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none"
            >
              {COLUMNS.map((col) => {
                const activeProject = projects.find(
                  (p) => p.id === (task?.project_id ?? projectId),
                );
                return (
                  <option key={col.status} value={col.status}>
                    {columnLabel(activeProject, col.status, t(col.labelKey))}
                  </option>
                );
              })}
            </select>
          </div>

          {task ? null : (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-project"
                className="font-mono text-xs uppercase tracking-wider text-muted"
              >
                {t("tasks.form.projectLabel")}
              </label>
              <select
                id="task-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-11 sm:h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name || t("projects.defaultName")}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id="task-due-date"
            label={t("tasks.form.dueDateLabel")}
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              if (!e.target.value) setDueTime("");
            }}
          />
          <TimePicker
            id="task-due-time"
            label={t("tasks.form.dueTimeLabel")}
            value={dueTime}
            disabled={!dueDate}
            onChange={setDueTime}
          />
        </div>

        {/* A task that is already done has passed its repetition on. */}
        {dueIso && task?.status !== "done" ? (
          <RepeatField value={repeat} due={new Date(dueIso)} onChange={setRepeat} />
        ) : null}

        {dueIso ? (
          <ReminderField
            value={reminders}
            usual={usualReminders}
            due={new Date(dueIso)}
            timed={hasTime(new Date(dueIso))}
            onChange={setReminders}
            onHour={chooseHour}
          />
        ) : null}

        {dueIso && finalTitle ? (
          <div className="-mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={googleCalendarUrl(finalTitle, dueIso)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted underline hover:text-fg"
            >
              <CalendarPlus className="h-4 w-4" />
              {t("tasks.form.addToGoogleCalendar")}
            </a>
            <button
              type="button"
              onClick={() =>
                downloadCalendarIcs({
                  title: finalTitle,
                  description,
                  dueAt: dueIso,
                  reminders: reminders ?? usualReminders,
                  repeat: writeRepeat(repeat, dueIso, task?.repeat),
                })
              }
              className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted underline hover:text-fg cursor-pointer touch-manipulation"
            >
              <Download className="h-4 w-4" />
              {t("tasks.form.downloadCalendarIcs")}
            </button>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="task-tags"
            className="font-mono text-xs uppercase tracking-wider text-muted"
          >
            {t("tasks.form.tagsLabel")}
          </label>
          <div className="flex min-h-11 sm:min-h-9 flex-wrap items-center gap-1.5 rounded-[8px] border border-line bg-surface p-2 focus-within:border-fg">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-[6px] border border-line bg-bg px-2 py-0.5 font-mono text-xs text-fg"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((item) => item !== tag))}
                  aria-label={t("tasks.form.removeTagLabel", { tag })}
                  className="inline-flex h-5 w-5 items-center justify-center text-muted hover:text-fg cursor-pointer"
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
              className="min-w-[120px] flex-1 bg-transparent px-1 text-base sm:text-sm text-fg placeholder:text-subtle focus:outline-none"
            />
          </div>
        </div>

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="mt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-line pt-4">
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
