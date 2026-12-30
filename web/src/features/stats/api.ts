import { apiRequest } from "../../shared/lib/api";
import type { DayActivity } from "./summary";

export async function getStats(days: number, projectId: string): Promise<DayActivity[]> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = new URLSearchParams({ days: String(days), tz });
  if (projectId) query.set("project_id", projectId);
  return (await apiRequest<{ days: DayActivity[] }>(`/stats?${query.toString()}`)).days;
}
