// The phone app uses this file too, so it must not import anything that needs a browser.

export interface DayActivity {
  /** Calendar day, as in 2026-12-28. */
  date: string;
  focus_seconds: number;
  focus_count: number;
  tasks_completed: number;
}

/** The longest period is a whole number of weeks, because it is drawn in weekly bars. */
export const PERIODS = [7, 30, 84] as const;
export type Period = (typeof PERIODS)[number];

export interface Totals {
  focusSeconds: number;
  focusCount: number;
  tasksCompleted: number;
  activeDays: number;
}

/** One bar: a day, or a week in the longest period. */
export interface Bucket {
  from: string;
  to: string;
  focusSeconds: number;
  tasksCompleted: number;
}

export function sumDays(days: DayActivity[]): Totals {
  const totals: Totals = { focusSeconds: 0, focusCount: 0, tasksCompleted: 0, activeDays: 0 };
  for (const day of days) {
    totals.focusSeconds += day.focus_seconds;
    totals.focusCount += day.focus_count;
    totals.tasksCompleted += day.tasks_completed;
    if (day.focus_count > 0 || day.tasks_completed > 0) totals.activeDays += 1;
  }
  return totals;
}

export function toBuckets(days: DayActivity[], size: number): Bucket[] {
  const buckets: Bucket[] = [];
  for (let start = 0; start < days.length; start += size) {
    const chunk = days.slice(start, start + size);
    const totals = sumDays(chunk);
    buckets.push({
      from: chunk[0]?.date ?? "",
      to: chunk.at(-1)?.date ?? "",
      focusSeconds: totals.focusSeconds,
      tasksCompleted: totals.tasksCompleted,
    });
  }
  return buckets;
}

const HOUR = 3600;
export const FOCUS_STEPS = [0.25, 0.5, 1, 2, 3, 4, 6, 8, 12, 24, 48].map((hours) => hours * HOUR);
export const TASK_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];

/** At most four round steps, starting at zero and reaching the highest value. */
export function axisTicks(max: number, steps: number[]): number[] {
  const step = steps.find((value) => value * 4 >= max) ?? Math.ceil(max / 4);
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}min`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}min`;
}

// Noon keeps the calendar day whatever the daylight saving rules are.
const toDate = (day: string) => new Date(`${day}T12:00:00`);

export function formatDay(
  day: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
): string {
  return new Intl.DateTimeFormat(locale, options).format(toDate(day)).replaceAll(".", "");
}

export function formatBucket({ from, to }: Bucket, locale: string): string {
  if (from === to) {
    return formatDay(from, locale, { weekday: "short", day: "numeric", month: "short" });
  }
  return `${formatDay(from, locale)} – ${formatDay(to, locale)}`;
}
