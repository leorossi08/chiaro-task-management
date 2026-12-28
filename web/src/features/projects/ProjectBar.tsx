import { FolderPlus, Settings2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/ui/Button";
import type { Project } from "./api";

interface ProjectBarProps {
  projects: Project[];
  currentId: string;
  onSelect: (id: string) => void;
  onEdit: () => void;
  onNew: () => void;
}

export function ProjectBar({ projects, currentId, onSelect, onEdit, onNew }: ProjectBarProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={t("projects.selectLabel")}
        value={currentId}
        onChange={(event) => onSelect(event.target.value)}
        className="h-10 min-w-0 flex-1 cursor-pointer rounded-[8px] border border-line bg-surface px-3 text-base font-medium text-fg focus:border-fg focus:outline-none sm:h-8 sm:max-w-xs sm:flex-none sm:text-sm"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name || t("projects.defaultName")}
          </option>
        ))}
      </select>
      <Button size="sm" onClick={onEdit} aria-label={t("projects.edit")} title={t("projects.edit")}>
        <Settings2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{t("projects.edit")}</span>
      </Button>
      <Button size="sm" onClick={onNew} aria-label={t("projects.new")} title={t("projects.new")}>
        <FolderPlus className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{t("projects.new")}</span>
      </Button>
    </div>
  );
}
