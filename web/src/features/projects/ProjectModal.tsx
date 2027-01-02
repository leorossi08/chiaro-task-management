import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { getActiveLanguage } from "../../shared/i18n/index";
import { PROJECT_TEMPLATES, type ProjectTemplate } from "../../shared/lib/projectTemplates";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { isTouchPrimary } from "../../shared/lib/pointer";
import { Modal } from "../../shared/ui/Modal";
import { COLUMNS } from "../tasks/types";
import type { Project, ProjectChanges } from "./api";

interface ProjectModalProps {
  mode: "new" | "edit" | null;
  project: Project;
  canDelete: boolean;
  onClose: () => void;
  onCreate: (name: string, titles: string[]) => Promise<void>;
  onUpdate: (id: string, changes: ProjectChanges) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ProjectModal(props: ProjectModalProps) {
  const { mode, project, canDelete, onClose, onCreate, onUpdate, onDelete } = props;
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [labelTodo, setLabelTodo] = useState("");
  const [labelDoing, setLabelDoing] = useState("");
  const [labelDone, setLabelDone] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setName(mode === "edit" ? project.name || t("projects.defaultName") : "");
    setLabelTodo(mode === "edit" ? project.label_todo ?? "" : "");
    setLabelDoing(mode === "edit" ? project.label_doing ?? "" : "");
    setLabelDone(mode === "edit" ? project.label_done ?? "" : "");
    setTemplate(null);
    setConfirming(false);
    setError(null);
  }, [mode, project, t]);

  function choose(next: ProjectTemplate | null) {
    // A name the person typed stays.
    if (!name.trim() || name === template?.name) setName(next?.name ?? "");
    setTemplate(next);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onClose();
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => {
      if (mode === "new") return onCreate(name, template?.tasks ?? []);
      const changes: ProjectChanges = {};
      // The automatic first project keeps its translated name until it is renamed.
      const nameUnchanged = !project.name && name === t("projects.defaultName");
      if (!nameUnchanged && name !== project.name) changes.name = name;
      const nextTodo = labelTodo.trim() || null;
      const nextDoing = labelDoing.trim() || null;
      const nextDone = labelDone.trim() || null;
      if (nextTodo !== (project.label_todo ?? null)) changes.label_todo = nextTodo;
      if (nextDoing !== (project.label_doing ?? null)) changes.label_doing = nextDoing;
      if (nextDone !== (project.label_done ?? null)) changes.label_done = nextDone;
      return Object.keys(changes).length === 0 ? Promise.resolve() : onUpdate(project.id, changes);
    });
  }

  const labelFields = [
    { status: "todo" as const, value: labelTodo, set: setLabelTodo },
    { status: "doing" as const, value: labelDoing, set: setLabelDoing },
    { status: "done" as const, value: labelDone, set: setLabelDone },
  ];

  return (
    <Modal
      open={mode !== null}
      title={mode === "new" ? t("projects.new") : t("projects.edit")}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="project-name"
          label={t("projects.name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={60}
          autoFocus={mode === "new" || !isTouchPrimary()}
        />

        {mode === "edit" ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-mono text-xs uppercase tracking-wider text-muted">
              {t("projects.columnLabels")}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {labelFields.map(({ status, value, set }) => {
                const col = COLUMNS.find((c) => c.status === status)!;
                const fallback = t(col.labelKey);
                return (
                  <input
                    key={status}
                    id={`project-label-${status}`}
                    type="text"
                    aria-label={fallback}
                    value={value}
                    onChange={(event) => set(event.target.value)}
                    placeholder={fallback}
                    maxLength={24}
                    className="h-11 sm:h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg placeholder:text-subtle focus:border-fg focus:outline-none"
                  />
                );
              })}
            </div>
          </fieldset>
        ) : null}

        {mode === "new" ? (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 font-mono text-xs uppercase tracking-wider text-muted">
              {t("projects.startWith")}
            </legend>
            {[null, ...PROJECT_TEMPLATES[getActiveLanguage()]].map((item) => (
              <label
                key={item?.id ?? "empty"}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[8px] border border-line px-3 text-sm hover:bg-surface has-checked:border-fg sm:min-h-9"
              >
                <input
                  type="radio"
                  name="project-template"
                  checked={item?.id === template?.id}
                  onChange={() => choose(item)}
                  className="accent-fg"
                />
                {item?.name ?? t("projects.empty")}
                {item ? (
                  <span className="ml-auto text-xs text-subtle">
                    {t("tasks.columns.count", {
                      count: item.tasks.length,
                      formattedCount: item.tasks.length,
                    })}
                  </span>
                ) : null}
              </label>
            ))}
          </fieldset>
        ) : null}

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="mt-2 flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={busy}>
            {mode === "new" ? t("projects.create") : t("common.save")}
          </Button>
        </div>

        {mode === "edit" && canDelete ? (
          <div className="border-t border-line pt-4">
            {confirming ? (
              <p className="mb-2 text-xs text-danger">{t("projects.deleteWarning")}</p>
            ) : null}
            <Button
              variant="danger"
              size="sm"
              className="w-full"
              disabled={busy}
              onClick={() =>
                confirming ? void run(() => onDelete(project.id)) : setConfirming(true)
              }
            >
              {confirming ? t("projects.deleteConfirm") : t("projects.delete")}
            </Button>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
