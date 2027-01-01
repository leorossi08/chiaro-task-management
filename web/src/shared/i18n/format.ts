import { getTimeFormat } from "../theme/timeFormat";
import type { AppLanguage } from "./index";

export function formatNumber(value: number, locale: AppLanguage): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatDueDate(iso: string | null, locale: AppLanguage): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24),
  );

  const hasTime = date.getHours() !== 0 || date.getMinutes() !== 0;
  const timePart = hasTime
    ? ` ${new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: getTimeFormat() === "12h",
      }).format(date)}`
    : "";

  if (diffDays >= -1 && diffDays <= 1) {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      diffDays,
      "day",
    );
    return `${relative}${timePart}`;
  }

  if (diffDays > 1 && diffDays <= 6) {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(date);
    return `${weekday}${timePart}`;
  }

  const formatted = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
  })
    .format(date)
    .replace(".", "");
  return `${formatted}${timePart}`;
}
