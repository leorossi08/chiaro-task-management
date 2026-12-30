import type { TaskFields } from "@/data/types";

const LINK = /https?:\/\/[^\s]+/gi;
const MAX_TITLE = 160;
const MAX_DESCRIPTION = 10_000;

/** The first line with words names the task. A link alone is named after its site. */
export function taskFromShare(text: string): Pick<TaskFields, "title" | "description"> {
  const whole = text.trim();
  const lines = whole.split("\n").map((line) => line.replace(LINK, "").replace(/\s+/g, " ").trim());
  const site = /https?:\/\/(?:www\.)?([^\s/?#:]+)/i.exec(whole)?.[1];
  const title = (lines.find(Boolean) ?? site ?? "").slice(0, MAX_TITLE).trimEnd();
  return { title, description: whole === title ? "" : whole.slice(0, MAX_DESCRIPTION) };
}
