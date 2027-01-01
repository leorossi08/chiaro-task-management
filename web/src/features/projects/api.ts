import { apiRequest } from "../../shared/lib/api";
import type { TaskStatus } from "../tasks/types";

export interface Project {
  id: string;
  /** Empty for the automatic first project. */
  name: string;
  color_todo: string | null;
  color_doing: string | null;
  color_done: string | null;
  label_todo?: string | null;
  label_doing?: string | null;
  label_done?: string | null;
  created_at: string;
}

export type ProjectChanges = Partial<
  Pick<Project, "name" | `color_${TaskStatus}` | `label_${TaskStatus}`>
>;

export function columnLabel(
  project: Project | null | undefined,
  status: TaskStatus,
  fallback: string,
): string {
  const custom = project?.[`label_${status}`]?.trim();
  return custom || fallback;
}

export function listProjects(): Promise<Project[]> {
  return apiRequest<Project[]>("/projects");
}

export function createProject(name: string): Promise<Project> {
  return apiRequest<Project>("/projects", { method: "POST", body: { name } });
}

export function updateProject(id: string, changes: ProjectChanges): Promise<Project> {
  return apiRequest<Project>(`/projects/${id}`, { method: "PATCH", body: changes });
}

export function deleteProject(id: string): Promise<void> {
  return apiRequest<void>(`/projects/${id}`, { method: "DELETE" });
}
