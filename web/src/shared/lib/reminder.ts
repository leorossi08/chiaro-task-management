/**
 * How long before the due date the phone warns. The same values are kept by the API. A task
 * without a choice of its own follows the usual one of the account.
 */
export const REMINDER_CHOICES = ["off", "onTime", "tenMinutes", "oneHour", "oneDay"] as const;

export type ReminderChoice = (typeof REMINDER_CHOICES)[number];

/** Minutes and hours before mean nothing without an hour: they count as "that day". */
const DAY_CHOICES = ["off", "onTime", "oneDay"] as const;

export type ReminderLabel = `choices.${ReminderChoice}` | "dayChoices.onTime" | "dayChoices.oneDay";

/** `timed` says whether the due date has an hour. */
export function reminderOptions(
  timed: boolean,
): { value: ReminderChoice; labelKey: `tasks.reminder.${ReminderLabel}` }[] {
  return (timed ? REMINDER_CHOICES : DAY_CHOICES).map((value) => ({
    value,
    labelKey: reminderLabel(value, timed),
  }));
}

export function reminderLabel(
  choice: ReminderChoice,
  timed: boolean,
): `tasks.reminder.${ReminderLabel}` {
  if (timed || choice === "off") return `tasks.reminder.choices.${choice}`;
  return `tasks.reminder.dayChoices.${choice === "oneDay" ? "oneDay" : "onTime"}`;
}
