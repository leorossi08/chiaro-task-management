import { apiRequest } from "../../shared/lib/api";
import type { ReminderChoice } from "../../shared/lib/reminder";
import type { Task, TaskListResponse, TaskSort, TaskStatus } from "./types";

export interface ListTasksParams {
  project_id?: string;
  status?: TaskStatus;
  search?: string;
  tag?: string;
  overdue?: boolean;
  deleted?: boolean;
  sort?: TaskSort;
  page?: number;
  page_size?: number;
}

export function listTasks(params: ListTasksParams = {}): Promise<TaskListResponse> {
  const qs = new URLSearchParams();
  if (params.project_id) qs.set("project_id", params.project_id);
  if (params.status) qs.set("status", params.status);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.tag?.trim()) qs.set("tag", params.tag.trim());
  if (params.overdue) qs.set("overdue", "true");
  if (params.deleted) qs.set("deleted", "true");
  if (params.sort) qs.set("sort", params.sort);
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));
  const query = qs.toString();
  return apiRequest<TaskListResponse>(`/tasks${query ? `?${query}` : ""}`);
}

export function listTags(projectId: string): Promise<{ tags: string[] }> {
  return apiRequest<{ tags: string[] }>(`/tasks/tags?project_id=${projectId}`);
}

export interface CreateTaskPayload {
  project_id?: string;
  title: string;
  description?: string;
  status?: TaskStatus;
  due_at?: string | null;
  tags?: string[];
  repeat?: string | null;
  reminder?: ReminderChoice | null;
}

export function createTask(payload: CreateTaskPayload): Promise<Task> {
  return apiRequest<Task>("/tasks", { method: "POST", body: payload });
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string;
  status?: TaskStatus;
  due_at?: string | null;
  clear_due_at?: boolean;
  tags?: string[];
  repeat?: string | null;
  clear_repeat?: boolean;
  reminder?: ReminderChoice | null;
  clear_reminder?: boolean;
  /** Sent when a repeating task is completed. */
  next_due_at?: string;
}

export function updateTask(taskId: string, payload: UpdateTaskPayload): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}`, { method: "PATCH", body: payload });
}

export function moveTask(
  taskId: string,
  payload: { status: TaskStatus; position: number; next_due_at?: string },
): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}/move`, { method: "POST", body: payload });
}

export function duplicateTask(taskId: string): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}/duplicate`, { method: "POST" });
}

export function deleteTask(taskId: string): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}`, { method: "DELETE" });
}

export function restoreTask(taskId: string): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}/restore`, { method: "POST" });
}

export function purgeTask(taskId: string): Promise<void> {
  return apiRequest<void>(`/tasks/${taskId}/purge`, { method: "DELETE" });
}
