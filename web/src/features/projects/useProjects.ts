import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { createTask } from "../tasks/api";
import * as projectsApi from "./api";
import type { TaskStatus } from "../tasks/types";
import type { Project, ProjectChanges } from "./api";

export const PROJECT_STORAGE_KEY = "chiaro.project";

function readSaved(): string | null {
  try {
    return window.localStorage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function useProjects() {
  const { t } = useTranslation();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(readSaved);
  const [error, setError] = useState<string | null>(null);

  // Falls back to the first project when the saved one no longer exists.
  const current = projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  const load = useCallback(async () => {
    setError(null);
    try {
      setProjects(await projectsApi.listProjects());
    } catch (err) {
      setError(translateApiError(err, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    try {
      window.localStorage.setItem(PROJECT_STORAGE_KEY, id);
    } catch {
      // The choice still applies, it just will not survive a reload.
    }
  }, []);

  const create = useCallback(
    async (name: string, titles: string[] = []) => {
      const created = await projectsApi.createProject(name);
      try {
        // One at a time, to keep the order of the template.
        for (const title of titles) await createTask({ title, project_id: created.id });
      } catch (err) {
        // Never leaves a project by half, as when the limit of tasks is reached.
        await projectsApi.deleteProject(created.id).catch(() => load());
        throw err;
      }
      setProjects((prev) => [...prev, created]);
      select(created.id);
    },
    [load, select],
  );

  const update = useCallback(async (id: string, changes: ProjectChanges) => {
    const updated = await projectsApi.updateProject(id, changes);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
  }, []);

  /** Paints the column at once and puts the old colour back if saving fails. */
  const setColor = useCallback(
    async (project: Project, status: TaskStatus, color: string | null) => {
      const key = `color_${status}` as const;
      setProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, [key]: color } : p)));
      try {
        await projectsApi.updateProject(project.id, { [key]: color });
      } catch (err) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === project.id && p[key] === color ? { ...p, [key]: project[key] } : p,
          ),
        );
        throw err;
      }
    },
    [],
  );

  const remove = useCallback(async (id: string) => {
    await projectsApi.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return { projects, current, error, load, select, create, update, setColor, remove };
}
