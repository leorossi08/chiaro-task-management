import i18n from "i18next";
import type { Store } from "@/data/store";
import { lock } from "@/features/lock/lock";
import { appLanguage } from "@/i18n";
import { formatDate, formatTime, hasTime } from "@/i18n/format";
import { notices } from "@/platform/notifications";
import { prefs } from "@/platform/prefs";
import { applyReminders, planReminders } from "./plan";

const OLD_KEY = "chiaro.reminders";
const OLD_CHOICES: Record<string, number[]> = {
  off: [],
  onTime: [0],
  tenMinutes: [10],
  oneHour: [60],
  oneDay: [24 * 60],
};

/** Until version 0.3 the usual choice was kept on each phone. It moves to the account once. */
async function moveOldChoice(store: Store) {
  const old = prefs.get(OLD_KEY);
  if (old === null) return;
  const reminders = OLD_CHOICES[old];
  if (reminders) {
    await store.write({ type: "user.update", id: "me", at: new Date().toISOString(), reminders });
  }
  prefs.remove(OLD_KEY);
}

let queue: Promise<void> = Promise.resolve();

/** One at a time, in order, so that an older plan never wins over a newer one. */
function applying(work: () => Promise<void>): Promise<void> {
  queue = queue.then(work).catch(() => undefined);
  return queue;
}

/** Schedules what the local copy asks for. Works with the app closed, outside of React. */
export const refreshReminders = (store: Store) =>
  applying(async () => {
    await moveOldChoice(store);
    const [tasks, projects, usual, snoozed] = await Promise.all([
      store.tasks(),
      store.projects(),
      store.usualReminders(),
      store.snoozes(),
    ]);
    const language = appLanguage();
    const wanted = planReminders({
      tasks,
      snoozed,
      usual,
      now: new Date(),
      hidden: lock.enabled() ? i18n.t("mobile.reminders.hidden") : null,
      describe(task, dueAt) {
        const date = new Date(dueAt);
        const day = formatDate(date, language);
        const when = hasTime(date) ? `${day} ${formatTime(date, language)}` : day;
        const project = projects.find(({ id }) => id === task.project_id);
        const name = project?.name || i18n.t("projects.defaultName");
        return `${i18n.t("mobile.reminders.due", { when })} · ${name}`;
      },
    });
    await applyReminders(notices, wanted);
  });

/** Nothing of an account may appear after it leaves the phone. */
export const clearReminders = () => applying(() => notices.clear());
