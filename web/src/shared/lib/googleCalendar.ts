import { hasTime } from "./dueTime";

const HALF_HOUR = 30 * 60 * 1000;

const pad = (value: number) => String(value).padStart(2, "0");

/** 20261231T180000Z */
const utcStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** 20261231, on the user's calendar. */
const localDay = (date: Date) =>
  `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;

/**
 * A link that opens Google Calendar with the event filled in. No sign-in or API: nothing is
 * sent until the person opens it, and only the title and the deadline go.
 */
export function googleCalendarUrl(title: string, dueAt: string): string {
  const start = new Date(dueAt);
  // A deadline without a time becomes an all-day event.
  const allDay = !hasTime(start);
  const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  const dates = allDay
    ? `${localDay(start)}/${localDay(next)}`
    : `${utcStamp(start)}/${utcStamp(new Date(start.getTime() + HALF_HOUR))}`;
  const query = new URLSearchParams({ action: "TEMPLATE", text: title, dates });
  return `https://calendar.google.com/calendar/render?${query}`;
}
