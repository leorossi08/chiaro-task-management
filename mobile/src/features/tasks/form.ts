import { readRepeat, writeRepeat, type RepeatChoice } from "@web/shared/lib/repeat";
import type { TaskFields } from "@/data/types";

/** Lower case, without blanks or repetitions, like the API does. */
export function cleanTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

/** Only what changed is sent, so an edit made on the site to another field survives. */
export function changesBetween(before: TaskFields, after: TaskFields): Partial<TaskFields> {
  const changed = Object.entries(after).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key as keyof TaskFields]),
  );
  return Object.fromEntries(changed) as Partial<TaskFields>;
}

/** The name the API gives to a copy, within its limit of 160 characters. */
export function copyTitle(title: string): string {
  const suffix = " (2)";
  return `${title.slice(0, 160 - suffix.length).trimEnd()}${suffix}`;
}

/**
 * The rule to save. A task dragged on the calendar is off the day of its monthly rule, and
 * editing anything but the due date or the repetition must not change that rule.
 */
export function repeatRule(
  choice: RepeatChoice,
  due: string | null,
  before: Pick<TaskFields, "due_at" | "repeat">,
): string | null {
  const same =
    due !== null &&
    due === before.due_at &&
    choice.kind === "monthly" &&
    readRepeat(before.repeat).kind === "monthly";
  return same ? before.repeat : writeRepeat(choice, due, before.repeat);
}
