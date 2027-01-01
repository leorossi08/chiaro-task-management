import { shownReminders } from "./reminder";

const HALF_HOUR = 30 * 60 * 1000;
const DAY_MINUTES = 24 * 60;
const ICS_WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

const pad = (value: number) => String(value).padStart(2, "0");

/** 20261231T180000Z */
const utcStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** 20261231 (local date for all-day events). */
const localDay = (date: Date) =>
  `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;

function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function rruleFromRepeat(repeat: string | null | undefined): string | null {
  if (!repeat) return null;
  if (repeat === "daily") return "FREQ=DAILY";
  if (repeat.startsWith("weekly:")) {
    const days = repeat
      .slice("weekly:".length)
      .split(",")
      .map((d) => ICS_WEEKDAYS[Number(d)])
      .filter((d): d is (typeof ICS_WEEKDAYS)[number] => Boolean(d));
    return days.length > 0 ? `FREQ=WEEKLY;BYDAY=${days.join(",")}` : null;
  }
  if (repeat.startsWith("monthly:")) {
    const day = Number(repeat.slice("monthly:".length));
    if (Number.isInteger(day) && day >= 1 && day <= 31) {
      return `FREQ=MONTHLY;BYMONTHDAY=${day}`;
    }
  }
  return null;
}

function alarmTrigger(minutesBefore: number): string {
  if (minutesBefore <= 0) return "PT0S";
  if (minutesBefore % DAY_MINUTES === 0) return `-P${minutesBefore / DAY_MINUTES}D`;
  if (minutesBefore % 60 === 0) return `-PT${minutesBefore / 60}H`;
  return `-PT${minutesBefore}M`;
}

export interface CalendarIcsInput {
  title: string;
  dueAt: string;
  description?: string;
  reminders?: number[];
  repeat?: string | null;
  uid?: string;
  now?: Date;
}

/**
 * Generates an RFC 5545 iCalendar (.ics) file with VALARM reminders and optional RRULE.
 * Supported natively by Google Calendar, Samsung Calendar, and Apple Calendar.
 */
export function buildCalendarIcs(input: CalendarIcsInput): string {
  const start = new Date(input.dueAt);
  const allDay = start.getHours() === 23 && start.getMinutes() === 59;
  const end = allDay
    ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
    : new Date(start.getTime() + HALF_HOUR);

  const uid = input.uid ?? `${start.getTime()}-${Math.random().toString(36).slice(2, 10)}@chiaro.app`;
  const stamp = utcStamp(input.now ?? new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Chiaro//Task Management//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    allDay ? `DTSTART;VALUE=DATE:${localDay(start)}` : `DTSTART:${utcStamp(start)}`,
    allDay ? `DTEND;VALUE=DATE:${localDay(end)}` : `DTEND:${utcStamp(end)}`,
    `SUMMARY:${escapeIcs(input.title.trim())}`,
  ];

  const description = input.description?.trim();
  if (description) {
    lines.push(`DESCRIPTION:${escapeIcs(description)}`);
  }

  const rrule = rruleFromRepeat(input.repeat);
  if (rrule) {
    lines.push(`RRULE:${rrule}`);
  }

  const reminders = shownReminders(input.reminders ?? [], !allDay);
  for (const minutes of reminders) {
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcs(input.title.trim())}`,
      `TRIGGER:${alarmTrigger(minutes)}`,
      "END:VALARM",
    );
  }

  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function calendarFileName(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${slug || "chiaro-evento"}.ics`;
}

export function downloadCalendarIcs(input: CalendarIcsInput): void {
  const content = buildCalendarIcs(input);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = calendarFileName(input.title);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
