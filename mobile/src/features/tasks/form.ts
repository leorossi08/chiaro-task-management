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
