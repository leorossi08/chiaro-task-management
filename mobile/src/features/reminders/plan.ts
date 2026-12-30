import { REMINDER_UNITS, shownReminders } from "@web/shared/lib/reminder";
import type { Snooze, Task } from "@/data/types";
import { hasTime } from "@/i18n/format";
import type { Notice, NoticeCenter } from "@/platform/notice";

/** A due date without an hour ends at 23:59, too late to be warned about. */
const MORNING = 9;

/** Android refuses more than 500 alarms from one app. The later ones enter as these go by. */
const MAX_PLANNED = 400;

export function reminderTimes(dueAt: string, reminders: number[]): Date[] {
  const due = new Date(dueAt);
  const timed = hasTime(due);
  return shownReminders(reminders, timed).map((minutes) => {
    if (timed) return new Date(due.getTime() - minutes * 60_000);
    const at = new Date(due);
    at.setHours(MORNING, 0, 0, 0);
    at.setDate(at.getDate() - minutes / REMINDER_UNITS.days);
    return at;
  });
}

const noticeId = (taskId: string, at: Date) => `task:${taskId}:${at.getTime()}`;

export const taskOfNotice = (id: string) => id.split(":")[1] ?? "";

interface PlanInput {
  tasks: Task[];
  /** For the tasks without a choice of their own. */
  usual: number[];
  snoozed: Map<string, Snooze>;
  /** Said in place of the title and the details while the app is locked. */
  hidden: string | null;
  now: Date;
  describe: (task: Task, dueAt: string) => string;
}

export function planReminders(input: PlanInput): Notice[] {
  const { tasks, usual, snoozed, hidden, now, describe } = input;
  const planned = tasks.flatMap((task) => {
    const { due_at } = task;
    if (!due_at || task.status === "done" || task.deleted_at) return [];
    const times = reminderTimes(due_at, task.reminders ?? usual);
    if (times.length === 0) return [];
    const snooze = snoozed.get(task.id);
    if (snooze && Date.parse(snooze.due_at) === Date.parse(due_at)) {
      times.push(new Date(snooze.until));
    }
    // A put off reminder may fall on the same minute as another one.
    const ahead = new Map(times.filter((at) => at > now).map((at) => [noticeId(task.id, at), at]));
    return [...ahead].map(([id, at]) => ({
      id,
      at,
      title: hidden === null ? task.title : "Chiaro",
      body: hidden ?? describe(task, due_at),
      link: `/task?id=${task.id}`,
      buttons: hidden === null,
      channel: "tasks" as const,
    }));
  });
  return planned.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_PLANNED);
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
