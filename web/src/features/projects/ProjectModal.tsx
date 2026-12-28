import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { COLUMNS, type TaskStatus } from "../tasks/types";
import type { Project, ProjectChanges } from "./api";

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

const DEFAULTS: Record<TaskStatus, string> = {
  todo: "#a855f7",
  doing: "#3b82f6",
  done: "#22c55e",
};

type Colors = Record<TaskStatus, string | null>;

interface ProjectModalProps {
  mode: "new" | "edit" | null;
  project: Project;
  canDelete: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  onUpdate: (id: string, changes: ProjectChanges) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function ProjectModal(props: ProjectModalProps) {
  const { mode, project, canDelete, onClose, onCreate, onUpdate, onDelete } = props;
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [colors, setColors] = useState<Colors>({ todo: null, doing: null, done: null });
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    const editing = mode === "edit";
    setName(editing ? project.name || t("projects.defaultName") : "");
    setColors({
      todo: editing ? project.color_todo : null,
      doing: editing ? project.color_doing : null,
      done: editing ? project.color_done : null,
    });
    setConfirming(false);
    setError(null);
  }, [mode, project, t]);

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
      if (mode === "new") return onCreate(name);
      // The automatic first project keeps its translated name until it is renamed.
      const unchanged = !project.name && name === t("projects.defaultName");
      return onUpdate(project.id, {
        ...(unchanged ? {} : { name }),
        color_todo: colors.todo,
        color_doing: colors.doing,
        color_done: colors.done,
      });
    });
  }

  return (
    <Modal
      open={mode !== null}
      title={mode === "new" ? t("projects.new") : t("projects.editTitle")}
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
          autoFocus
        />

        {mode === "edit"
          ? COLUMNS.map((column) => {
              const label = t(column.titleKey);
              const value = colors[column.status];
              const set = (next: string | null) =>
                setColors((prev) => ({ ...prev, [column.status]: next }));
              return (
                <fieldset key={column.status} className="flex flex-col gap-2">
                  <legend className="mb-2 font-mono text-xs uppercase tracking-wider text-muted">
                    {t("projects.colorOf", { column: label })}
                  </legend>
                  <div className="flex flex-wrap items-center gap-2">
                    {SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => set(swatch)}
                        aria-label={`${label}: ${swatch}`}
                        aria-pressed={(value ?? DEFAULTS[column.status]) === swatch}
                        style={{ backgroundColor: swatch }}
                        className="h-7 w-7 cursor-pointer rounded-full aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-fg"
                      />
                    ))}
                    <input
                      type="color"
                      value={value ?? DEFAULTS[column.status]}
                      onChange={(event) => set(event.target.value)}
                      aria-label={t("projects.customColor", { column: label })}
                      className="h-8 w-10 cursor-pointer rounded-[6px] border border-line bg-transparent"
                    />
                  </div>
                </fieldset>
              );
            })
          : null}

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="mt-2 flex items-center justify-end gap-2 border-t border-line pt-4">
          {mode === "edit" ? (
            <Button
              size="sm"
              variant="ghost"
              className="mr-auto"
              onClick={() => setColors({ todo: null, doing: null, done: null })}
            >
              {t("projects.resetColors")}
            </Button>
          ) : null}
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
