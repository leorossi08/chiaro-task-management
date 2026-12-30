/**
 * When the phone warns about a due date, in minutes before it. A task may have up to five; none
 * means no warning, and null follows the usual ones of the account.
 */
export const MAX_REMINDERS = 5;

/** Of an account that never chose: at the due time. */
export const USUAL_REMINDERS = [0];

export const REMINDER_UNITS = { minutes: 1, hours: 60, days: 24 * 60 } as const;

export type ReminderUnit = keyof typeof REMINDER_UNITS;

const DAY = REMINDER_UNITS.days;
const MAX_LEAD = 30 * DAY;
const SUGGESTED = [0, 10, 60, DAY];

const inOrder = (minutes: number[]) => [...new Set(minutes)].sort((a, b) => a - b);

/** `timed` says whether the due date has an hour. Without one, only whole days make sense. */
export function shownReminders(reminders: number[], timed: boolean): number[] {
  return inOrder(timed ? reminders : reminders.map((minutes) => minutes - (minutes % DAY)));
}

/** What can be turned on and off: the suggestions and the times the person wrote. */
export function reminderOptions(shown: number[], timed: boolean): number[] {
  return inOrder([...shownReminders(SUGGESTED, timed), ...shown]);
}

export function toggleReminder(shown: number[], minutes: number): number[] {
  return shown.includes(minutes)
    ? shown.filter((other) => other !== minutes)
    : inOrder([...shown, minutes]);
}

/** Null when it is not a whole number between 1 minute and 30 days. */
export function readLead(amount: string, unit: ReminderUnit): number | null {
  if (!/^\d{1,5}$/.test(amount.trim())) return null;
  const minutes = Number(amount) * REMINDER_UNITS[unit];
  return minutes >= 1 && minutes <= MAX_LEAD ? minutes : null;
}

/** The translation of a reminder, with the number it asks for. */
export function reminderText(minutes: number, timed: boolean) {
  if (!timed) {
    if (minutes < DAY) return { key: "tasks.reminder.thatDay", count: 0 } as const;
    return { key: "tasks.reminder.morning", count: Math.floor(minutes / DAY) } as const;
  }
  if (minutes === 0) return { key: "tasks.reminder.onTime", count: 0 } as const;
  if (minutes % DAY === 0) return { key: "tasks.reminder.days", count: minutes / DAY } as const;
  if (minutes % 60 === 0) return { key: "tasks.reminder.hours", count: minutes / 60 } as const;
  return { key: "tasks.reminder.minutes", count: minutes } as const;
}
