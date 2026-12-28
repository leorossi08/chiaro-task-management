import { apiRequest } from "../../shared/lib/api";

export interface DayActivity {
  /** Calendar day, as in 2026-12-28. */
  date: string;
  focus_seconds: number;
  focus_count: number;
  tasks_completed: number;
}

export async function getStats(days: number, projectId: string): Promise<DayActivity[]> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = new URLSearchParams({ days: String(days), tz });
  if (projectId) query.set("project_id", projectId);
  return (await apiRequest<{ days: DayActivity[] }>(`/stats?${query.toString()}`)).days;
}
