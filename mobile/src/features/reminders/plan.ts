import type { ReminderChoice, Snooze, Task } from "@/data/types";
import { hasTime } from "@/i18n/format";
import type { Notice, NoticeCenter } from "@/platform/notice";

export const REMINDER_CHOICES: ReminderChoice[] = [
  "off",
  "onTime",
  "tenMinutes",
  "oneHour",
  "oneDay",
];

const MINUTES = { onTime: 0, tenMinutes: 10, oneHour: 60, oneDay: 24 * 60 };

/** A due date without an hour ends at 23:59, too late to be warned about. */
const MORNING = 9;

export function reminderTime(dueAt: string, choice: ReminderChoice): Date | null {
  if (choice === "off") return null;
  const at = new Date(dueAt);
  if (!hasTime(at)) {
    at.setHours(MORNING, 0, 0, 0);
    if (choice === "oneDay") at.setDate(at.getDate() - 1);
    return at;
  }
  return new Date(at.getTime() - MINUTES[choice] * 60_000);
}

interface PlanInput {
  tasks: Task[];
  /** What was chosen for single tasks. */
  chosen: Map<string, ReminderChoice>;
  usual: ReminderChoice;
  snoozed: Map<string, Snooze>;
  /** Said in place of the title and the details while the app is locked. */
  hidden: string | null;
  now: Date;
  describe: (task: Task, dueAt: string) => string;
}

export function planReminders(input: PlanInput): Notice[] {
  const { tasks, chosen, usual, snoozed, hidden, now, describe } = input;
  return tasks.flatMap((task) => {
    if (!task.due_at || task.status === "done" || task.deleted_at) return [];
    let at = reminderTime(task.due_at, chosen.get(task.id) ?? usual);
    if (!at) return [];
    const snooze = snoozed.get(task.id);
    if (snooze && Date.parse(snooze.due_at) === Date.parse(task.due_at)) {
      const until = new Date(snooze.until);
      if (until > now) at = until;
    }
    if (at <= now) return [];
    return {
      id: `task:${task.id}`,
      at,
      title: hidden === null ? task.title : "Chiaro",
      body: hidden ?? describe(task, task.due_at),
      link: `/task?id=${task.id}`,
      buttons: hidden === null,
      channel: "tasks" as const,
    };
  });
}

/** Leaves the phone with exactly these task reminders, touching only what changed. */
export async function applyReminders(center: NoticeCenter, wanted: Notice[]): Promise<void> {
  const scheduled = await center.scheduled();
  const keep = new Set(wanted.map(({ id }) => id));
  for (const id of scheduled.keys()) {
    if (id.startsWith("task:") && !keep.has(id)) await center.cancel(id);
  }
  for (const notice of wanted) {
    const signature = JSON.stringify([notice.at, notice.title, notice.body, notice.buttons]);
    if (scheduled.get(notice.id) !== signature) await center.schedule(notice, signature);
  }
}
