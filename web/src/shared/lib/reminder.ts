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
/** A due date without an hour ends at 23:59, too late to be warned about. */
const MORNING = 9;

/** One tap adds any of these. */
export const REMINDER_LEADS: { unit: ReminderUnit; amounts: number[] }[] = [
  { unit: "minutes", amounts: [5, 10, 15, 30, 45] },
  { unit: "hours", amounts: [1, 2, 3, 6, 12] },
  { unit: "days", amounts: [1, 2, 3, 7, 15] },
];

const inOrder = (minutes: number[]) => [...new Set(minutes)].sort((a, b) => a - b);

/** `timed` says whether the due date has an hour. Without one, only whole days make sense. */
export function shownReminders(reminders: number[], timed: boolean): number[] {
  return inOrder(timed ? reminders : reminders.map((minutes) => minutes - (minutes % DAY)));
}

/** Minutes and hours before only make sense when the due date has an hour. */
export const needsHour = (minutes: number) => minutes % DAY !== 0;

/** When the phone warns. */
export function reminderTime(due: Date, minutes: number, timed: boolean): Date {
  if (timed) return new Date(due.getTime() - minutes * 60_000);
  const at = new Date(due);
  at.setHours(MORNING, 0, 0, 0);
  at.setDate(at.getDate() - Math.floor(minutes / DAY));
  return at;
}

/** As in "qui., 31 de dez., 14:50". */
export const formatReminderTime = (at: Date, language: string, hour12?: boolean) =>
  new Intl.DateTimeFormat(language, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    ...(hour12 === undefined ? {} : { hour12 }),
  }).format(at);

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
  if (minutes === 0 && !timed) return { key: "tasks.reminder.thatDay", count: 0 } as const;
  if (minutes === 0) return { key: "tasks.reminder.onTime", count: 0 } as const;
  if (minutes % DAY === 0) return { key: "tasks.reminder.days", count: minutes / DAY } as const;
  if (minutes % 60 === 0) return { key: "tasks.reminder.hours", count: minutes / 60 } as const;
  return { key: "tasks.reminder.minutes", count: minutes } as const;
}
