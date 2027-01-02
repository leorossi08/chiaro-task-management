/** The hour the site and the app give to a due date without a time. */
export const END_OF_DAY = { hours: 23, minutes: 59 };

/** False for a due date without a time, which is kept as 23:59 of its day. */
export const hasTime = (date: Date) =>
  date.getHours() !== END_OF_DAY.hours || date.getMinutes() !== END_OF_DAY.minutes;
