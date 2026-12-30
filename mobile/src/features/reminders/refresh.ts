import i18n from "i18next";
import type { Store } from "@/data/store";
import type { ReminderChoice } from "@/data/types";
import { lock } from "@/features/lock/lock";
import { appLanguage } from "@/i18n";
import { formatDate, formatTime, hasTime } from "@/i18n/format";
import { notices } from "@/platform/notifications";
import { prefs } from "@/platform/prefs";
import { applyReminders, planReminders, REMINDER_CHOICES } from "./plan";

const KEY = "chiaro.reminders";

export const usualReminder = {
  get: (): ReminderChoice =>
    REMINDER_CHOICES.find((choice) => choice === prefs.get(KEY)) ?? "onTime",
  set: (choice: ReminderChoice) => prefs.set(KEY, choice),
};

let queue: Promise<void> = Promise.resolve();

/** One at a time, in order, so that an older plan never wins over a newer one. */
function applying(work: () => Promise<void>): Promise<void> {
  queue = queue.then(work).catch(() => undefined);
  return queue;
}

/** Schedules what the local copy asks for. Works with the app closed, outside of React. */
export const refreshReminders = (store: Store) =>
  applying(async () => {
    const [tasks, projects, chosen, snoozed] = await Promise.all([
      store.tasks(),
      store.projects(),
      store.reminders(),
      store.snoozes(),
    ]);
    const language = appLanguage();
    const wanted = planReminders({
      tasks,
      chosen,
      snoozed,
      usual: usualReminder.get(),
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
