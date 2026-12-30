/**
 * When a task comes back after being completed. The rule is kept as text: "daily",
 * "weekly:1,3" (Sunday is 0) or "monthly:31", which is the last day in shorter months.
 */
export type RepeatKind = "daily" | "weekly" | "monthly";

export const REPEAT_KINDS: RepeatKind[] = ["daily", "weekly", "monthly"];

/** What a form edits. The day of the month follows the due date. */
export interface RepeatChoice {
  kind: RepeatKind | null;
  weekdays: number[];
}

const valuesOf = (rule: string) => (rule.split(":")[1] ?? "").split(",").filter(Boolean).map(Number);

const kindOf = (rule: string | null) =>
  REPEAT_KINDS.find((kind) => rule?.split(":")[0] === kind) ?? null;

export function readRepeat(rule: string | null): RepeatChoice {
  const kind = kindOf(rule);
  return { kind, weekdays: rule && kind === "weekly" ? valuesOf(rule) : [] };
}

const lastDayOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

/** The rule for a choice. `previous` is the one being edited, if there is one. */
export function writeRepeat(
  { kind, weekdays }: RepeatChoice,
  dueAt: string | null,
  previous: string | null = null,
): string | null {
  if (!kind || !dueAt) return null;
  const due = new Date(dueAt);
  if (kind === "daily") return "daily";
  if (kind === "weekly") {
    const days = weekdays.length > 0 ? weekdays : [due.getDay()];
    return `weekly:${[...days].sort().join(",")}`;
  }
  // In February, the 28th of a task for every 31st is still about the 31st.
  const day = due.getDate();
  const kept = kindOf(previous) === "monthly" && previous ? valuesOf(previous)[0] : undefined;
  const same = kept !== undefined && Math.min(kept, lastDayOfMonth(due)) === day;
  return `monthly:${same ? kept : day}`;
}

/** The first date of the rule after both the due date and now, at the same hour. */
export function nextDue(rule: string, dueAt: string, now: Date): Date | null {
  const kind = kindOf(rule);
  const values = valuesOf(rule);
  const due = new Date(dueAt);
  const start = due > now ? due : now;
  // Two months are enough to reach any day of the month.
  for (let days = 0; kind && days <= 62; days++) {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + days,
      due.getHours(),
      due.getMinutes(),
      due.getSeconds(),
    );
    if (date <= due || date <= now) continue;
    if (
      kind === "daily" ||
      (kind === "weekly" && values.includes(date.getDay())) ||
      (kind === "monthly" && date.getDate() === Math.min(values[0] ?? 1, lastDayOfMonth(date)))
    ) {
      return date;
    }
  }
  return null;
}

interface Repeating {
  status: string;
  repeat: string | null;
  due_at: string | null;
}

/** What goes with a completion, so that the API creates the next task. */
export function nextDueOf(task: Repeating, status: string, now: Date): { next_due_at?: string } {
  if (status !== "done" || task.status === "done" || !task.repeat || !task.due_at) return {};
  const next = nextDue(task.repeat, task.due_at, now);
  return next ? { next_due_at: next.toISOString() } : {};
}

export function weekdayName(day: number, language: string, weekday: "short" | "long" = "short") {
  // 1 January 2023 was a Sunday.
  return new Intl.DateTimeFormat(language, { weekday })
    .format(new Date(2023, 0, 1 + day))
    .replace(".", "");
}

interface RepeatWords {
  daily: string;
  monthly: (day: number) => string;
}

/** A few words for the card, as in "seg, qua". */
export function describeRepeat(rule: string, language: string, words: RepeatWords): string {
  const kind = kindOf(rule);
  const values = valuesOf(rule);
  if (kind === "weekly" && values.length < 7) {
    return values.map((day) => weekdayName(day, language)).join(", ");
  }
  return kind === "monthly" ? words.monthly(values[0] ?? 1) : words.daily;
}
