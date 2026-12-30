export type AppLanguage = "pt-BR" | "en-US" | "it-IT";

export interface DayNames {
  yesterday: string;
  today: string;
  tomorrow: string;
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** The hour the site and the app give to a due date without a time. */
export const END_OF_DAY = { hours: 23, minutes: 59 };

export const hasTime = (date: Date) =>
  date.getHours() !== END_OF_DAY.hours || date.getMinutes() !== END_OF_DAY.minutes;

export const formatTime = (date: Date, language: AppLanguage) =>
  new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" }).format(date);

/** Written by hand because Hermes, which runs the app, lacks Intl.RelativeTimeFormat. */
export function formatDay(date: Date, language: AppLanguage, names: DayNames, now: Date): string {
  const days = Math.round((startOfDay(date) - startOfDay(now)) / 86_400_000);
  if (days === -1) return names.yesterday;
  if (days === 0) return names.today;
  if (days === 1) return names.tomorrow;
  if (days > 1 && days <= 6) {
    return new Intl.DateTimeFormat(language, { weekday: "long" }).format(date);
  }
  const year = date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" as const };
  return new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", ...year })
    .format(date)
    .replace(".", "");
}

export function formatDue(iso: string, language: AppLanguage, names: DayNames, now: Date): string {
  const date = new Date(iso);
  const day = formatDay(date, language, names, now);
  return hasTime(date) ? `${day} ${formatTime(date, language)}` : day;
}

export const formatDate = (date: Date, language: AppLanguage) =>
  new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", year: "numeric" }).format(
    date,
  );
