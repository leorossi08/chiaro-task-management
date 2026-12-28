import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import type { Project, ProjectChanges } from "./api";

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
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setName(mode === "edit" ? project.name || t("projects.defaultName") : "");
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
      return unchanged ? Promise.resolve() : onUpdate(project.id, { name });
    });
  }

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
          autoFocus
        />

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
