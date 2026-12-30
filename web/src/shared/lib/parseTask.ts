export type TaskLanguage = "pt-BR" | "en-US" | "it-IT";

export interface ParsedTask {
  /** What was typed, without the words that say when. */
  title: string;
  due: Date;
}

interface Words {
  /** Words that lead to a date and leave the title with it: "até sexta", "by Friday". */
  before: string;
  today: string;
  tomorrow: string;
  afterTomorrow: string | null;
  /** From Sunday to Saturday. */
  weekdays: string[];
  /** Comes after a weekday and says nothing new: "sexta que vem". */
  afterWeekday: string;
  months: string[];
  /** Day and month in words. The groups are named because the order changes. */
  dayAndMonth: (months: string) => string;
  dayOfMonth: string;
  inDays: string;
  inWeeks: string;
  numericDate: "dmy" | "mdy";
  /** An hour that is one only next to a date: "sexta 10h". */
  time: string;
  /** An hour that is one anywhere: "às 10h", "at 3pm". */
  markedTime: string;
  noon: string;
}

const pt: Words = {
  before: "até|ate|para|pra|em|na|no|nesta|neste|esta|este|próxima|proxima|próximo|proximo",
  today: "hoje",
  tomorrow: "amanhã|amanha",
  afterTomorrow: "depois de amanhã|depois de amanha",
  // "Segunda" to "sexta" are also ordinals: "segunda parte" is not a Monday.
  weekdays: [
    "domingo",
    ...["segunda", "terça|terca", "quarta", "quinta", "sexta"].map(
      (day) =>
        `(?:${day})(?:[- ]feira|(?=\\s*(?:$|[,.;!?)]|\\d|(?:às|as|ao|de manhã|à|com|no|na|em|para|pra|e|que vem)(?:\\s|$))))`,
    ),
    "sábado|sabado",
  ],
  afterWeekday: "que vem",
  months: [
    "janeiro|jan",
    "fevereiro|fev",
    "março|marco|mar",
    "abril|abr",
    "maio|mai",
    "junho|jun",
    "julho|jul",
    "agosto|ago",
    "setembro|set",
    "outubro|out",
    "novembro|nov",
    "dezembro|dez",
  ],
  dayAndMonth: (months) =>
    `(?:dia )?(?<day>\\d{1,2})º? (?:de )?(?<month>${months})(?: (?:de )?(?<year>\\d{4}))?`,
  dayOfMonth: "dia (?<day>\\d{1,2})",
  inDays: "(?:daqui a|daqui|em) (?<count>\\d{1,3}) dias?",
  inWeeks: "(?:daqui a|daqui|em) (?<count>\\d{1,2}) semanas?",
  numericDate: "dmy",
  time: "(?<hour>\\d{1,2})(?:h(?<minute>\\d{2})?|:(?<minute2>\\d{2})h?| horas?)(?<half> da manhã| da tarde| da noite)?",
  markedTime:
    "(?:(?:às|as|à) (?<hour>\\d{1,2})(?:h(?<minute>\\d{2})?|:(?<minute2>\\d{2})h?| horas?)|às (?<hour2>\\d{1,2}))(?<half> da manhã| da tarde| da noite)?",
  noon: "(?:ao )?meio[- ]dia",
};

const en: Words = {
  before: "by|on|until|due|for|this|next",
  today: "today",
  tomorrow: "tomorrow",
  afterTomorrow: "(?:the )?day after tomorrow",
  weekdays: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
  afterWeekday: "next week",
  months: [
    "january|jan",
    "february|feb",
    "march|mar",
    "april|apr",
    "may",
    "june|jun",
    "july|jul",
    "august|aug",
    "september|sept|sep",
    "october|oct",
    "november|nov",
    "december|dec",
  ],
  dayAndMonth: (months) =>
    `(?:(?<month>${months}) (?<day>\\d{1,2})(?:st|nd|rd|th)?|(?<day2>\\d{1,2})(?:st|nd|rd|th)? (?:of )?(?<month2>${months}))(?:,? (?<year>\\d{4}))?`,
  dayOfMonth: "the (?<day>\\d{1,2})(?:st|nd|rd|th)",
  inDays: "in (?<count>\\d{1,3}) days?",
  inWeeks: "in (?<count>\\d{1,2}) weeks?",
  numericDate: "mdy",
  time: "(?<hour>\\d{1,2})(?:(?::(?<minute>\\d{2}))? ?(?<half>am|pm)|:(?<minute2>\\d{2}))",
  markedTime: "at (?<hour>\\d{1,2})(?::(?<minute>\\d{2}))?(?: ?(?<half>am|pm))?",
  noon: "(?:at )?noon",
};

const it: Words = {
  before: "entro|per|di|questo|questa|prossimo|prossima|il|la|lo|l'",
  today: "oggi",
  tomorrow: "domani",
  afterTomorrow: "dopodomani|dopo domani",
  weekdays: [
    "domenica",
    "lunedì|lunedi",
    "martedì|martedi",
    "mercoledì|mercoledi",
    "giovedì|giovedi",
    "venerdì|venerdi",
    "sabato",
  ],
  afterWeekday: "prossimo|prossima",
  months: [
    "gennaio|gen",
    "febbraio|feb",
    "marzo|mar",
    "aprile|apr",
    "maggio|mag",
    "giugno|giu",
    "luglio|lug",
    "agosto|ago",
    "settembre|set",
    "ottobre|ott",
    "novembre|nov",
    "dicembre|dic",
  ],
  dayAndMonth: (months) =>
    `(?<day>\\d{1,2})º? (?<month>${months})(?: (?<year>\\d{4}))?`,
  dayOfMonth: "giorno (?<day>\\d{1,2})",
  inDays: "(?:tra|fra) (?<count>\\d{1,3}) giorn[io]",
  inWeeks: "(?:tra|fra) (?<count>\\d{1,2}) settiman[ae]",
  numericDate: "dmy",
  time: "(?:ore )?(?<hour>\\d{1,2})[:.](?<minute>\\d{2})",
  markedTime: "(?:alle ore|alle|ore) (?<hour>\\d{1,2})(?:[:.](?<minute>\\d{2}))?",
  noon: "(?:a )?mezzogiorno",
};

const WORDS: Record<TaskLanguage, Words> = { "pt-BR": pt, "en-US": en, "it-IT": it };

type Groups = Record<string, string | undefined>;

interface Found {
  start: number;
  end: number;
  groups: Groups;
}

const LETTER = "0-9A-Za-zÀ-ÖØ-öø-ÿ";

/** Whole words only, with any amount of space between them. */
function find(text: string, pattern: string): Found | null {
  const spaced = pattern.replace(/ (?!\?)/g, "\\s+").replace(/ \?/g, "\\s*");
  const match = new RegExp(`(?<![${LETTER}/:.,])(?:${spaced})(?![${LETTER}/:])`, "i").exec(text);
  if (!match) return null;
  return { start: match.index, end: match.index + match[0].length, groups: match.groups ?? {} };
}

const addDays = (from: Date, days: number) =>
  new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);

/** Null for days that do not exist, such as February 30. */
function dayOf(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month, day);
  return date.getMonth() === month && date.getDate() === day ? date : null;
}

/** Without a year, a date that has passed means the next one. */
function nextDate(day: number, month: number, year: string | undefined, today: Date) {
  if (year) return dayOf(Number(year), month, day);
  // Up to eight years, for February 29.
  for (let ahead = 0; ahead <= 8; ahead++) {
    const date = dayOf(today.getFullYear() + ahead, month, day);
    if (date && date >= today) return date;
  }
  return null;
}

function nextDayOfMonth(day: number, today: Date) {
  for (let ahead = 0; ahead <= 2; ahead++) {
    const first = new Date(today.getFullYear(), today.getMonth() + ahead, 1);
    const date = dayOf(first.getFullYear(), first.getMonth(), day);
    if (date && date >= today) return date;
  }
  return null;
}

/** The first way of saying a date that is in the text. The most complete ones come first. */
function findDate(text: string, words: Words, today: Date): (Found & { date: Date }) | null {
  const lead = `(?:(?:${words.before}) )*`;
  const look = (pattern: string, toDate: (groups: Groups) => Date | null) => {
    const found = find(text, `${lead}(?:${pattern})`);
    const date = found && toDate(found.groups);
    return found && date ? { ...found, date } : null;
  };
  const monthOf = (name: string) =>
    words.months.findIndex((names) => names.split("|").includes(name.toLowerCase()));

  const numeric = "(?<first>\\d{1,2})/(?<second>\\d{1,2})(?:/(?<year>\\d{4}))?";
  return (
    look(words.dayAndMonth(words.months.join("|")), (g) =>
      nextDate(Number(g.day ?? g.day2), monthOf(g.month ?? g.month2 ?? ""), g.year, today),
    ) ??
    look(numeric, (g) => {
      const [day, month] =
        words.numericDate === "dmy" ? [g.first, g.second] : [g.second, g.first];
      return nextDate(Number(day), Number(month) - 1, g.year, today);
    }) ??
    look(words.inDays, (g) => addDays(today, Number(g.count))) ??
    look(words.inWeeks, (g) => addDays(today, Number(g.count) * 7)) ??
    (words.afterTomorrow ? look(words.afterTomorrow, () => addDays(today, 2)) : null) ??
    look(words.tomorrow, () => addDays(today, 1)) ??
    look(words.today, () => today) ??
    look(words.dayOfMonth, (g) => nextDayOfMonth(Number(g.day), today)) ??
    words.weekdays.reduce<(Found & { date: Date }) | null>(
      (found, names, weekday) =>
        found ??
        look(`(?:${names})(?: (?:${words.afterWeekday}))?`, () =>
          // The name of today means a week from now: for today, people say "today".
          addDays(today, (weekday - today.getDay() + 6) % 7 + 1),
        ),
      null,
    )
  );
}

function toTime(groups: Groups, language: TaskLanguage): [number, number] | null {
  let hour = Number(groups.hour ?? groups.hour2);
  const minute = Number(groups.minute ?? groups.minute2 ?? 0);
  const half = groups.half?.trim().toLowerCase();
  const afternoon = half === "pm" || half === "da tarde" || half === "da noite";
  if ((half === "am" || half === "pm") && (hour < 1 || hour > 12)) return null;
  if (afternoon && hour < 12) hour += 12;
  if ((half === "am" || half === "da manhã") && hour === 12) hour = 0;
  // "Call at 5" is in the afternoon.
  if (language === "en-US" && !half && !groups.minute && !groups.minute2 && hour >= 1 && hour <= 6) {
    hour += 12;
  }
  return hour <= 23 && minute <= 59 ? [hour, minute] : null;
}

type FoundTime = Found & { time: [number, number] };

function findTime(text: string, words: Words, language: TaskLanguage, date: Found | null) {
  const read = (found: Found | null): FoundTime | null => {
    const time = found && toTime(found.groups, language);
    return found && time ? { ...found, time } : null;
  };
  const noon = find(text, words.noon);
  if (noon) return { ...noon, time: [12, 0] } satisfies FoundTime;
  const marked = read(find(text, words.markedTime));
  if (marked || !date) return marked;
  // "Sexta 10h" is an hour, but "ler 2h amanhã" is how long it takes.
  const rest = text.slice(date.end);
  const near = read(find(rest, words.time));
  if (!near || !/^[\s,]*$/.test(rest.slice(0, near.start))) return null;
  return { ...near, start: near.start + date.end, end: near.end + date.end };
}

function without(text: string, spans: Found[]): string {
  const sorted = [...spans].sort((a, b) => b.start - a.start);
  const left = sorted.reduce((rest, { start, end }) => `${rest.slice(0, start)} ${rest.slice(end)}`, text);
  return left
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;–-]+|[\s,;–-]+$/g, "");
}

/**
 * Reads "Pagar luz sexta 10h" as the task "Pagar luz", due on Friday at 10:00. Without an hour
 * the task is due by 23:59, like in the form. Null when the text says no date.
 */
export function parseTask(text: string, language: TaskLanguage, now: Date): ParsedTask | null {
  const words = WORDS[language];
  const today = addDays(now, 0);
  const date = findDate(text, words, today);
  const time = findTime(text, words, language, date);
  if (!date && !time) return null;

  const title = without(text, [date, time].filter((found) => found !== null));
  if (!title) return null;

  const due = new Date(date?.date ?? today);
  const [hour, minute] = time?.time ?? [23, 59];
  due.setHours(hour, minute, 0, 0);
  if (!date && due <= now) due.setDate(due.getDate() + 1);
  return { title, due };
}
