import type { ProjectTemplate } from "@web/shared/lib/projectTemplates";
import type { Op } from "@/data/ops";

/** Everything goes to the outbox at once, so the project is created whole, even offline. */
export function projectOps(
  name: string,
  template: ProjectTemplate | null,
  newId: () => string,
  at: string,
): [Op, ...Op[]] {
  const id = newId();
  const tasks = (template?.tasks ?? []).map(
    (title): Op => ({
      type: "task.create",
      id: newId(),
      at,
      project_id: id,
      fields: { title, description: "", status: "todo", due_at: null, tags: [], repeat: null, reminders: null },
    }),
  );
  return [{ type: "project.create", id, at, name }, ...tasks];
}
