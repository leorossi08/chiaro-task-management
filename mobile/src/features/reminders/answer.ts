import { finishOp } from "@/features/tasks/column";
import type { Store } from "@/data/store";
import type { Button } from "@/platform/notice";

const SNOOZE_MS = 60 * 60_000;

/**
 * Does what a button of a reminder says. Android may deliver the same press twice when the app
 * is open but out of sight, so doing it again must change nothing.
 */
export async function answerReminder(store: Store, button: Button, taskId: string, now: Date) {
  const tasks = await store.tasks();
  if (button === "finish") {
    const op = finishOp(tasks, taskId, now.toISOString());
    if (op) await store.write(op);
    return;
  }
  const dueAt = tasks.find(({ id }) => id === taskId)?.due_at;
  if (dueAt) await store.snooze(taskId, dueAt, new Date(now.getTime() + SNOOZE_MS).toISOString());
}
