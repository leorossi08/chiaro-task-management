/** The formatting buttons, in the order they appear. Used by the site and by the app. */
export const FORMATS = ["heading", "bold", "italic", "bullets", "numbers", "checklist", "link"] as const;
export type Format = (typeof FORMATS)[number];

export interface Selection {
  start: number;
  end: number;
}

/** Replace `from` to `to` with `insert`, then select `selection`. */
export interface TextEdit {
  from: number;
  to: number;
  insert: string;
  selection: Selection;
}

/** What starts a line: its indentation, then a heading, list or checklist sign. */
const LINE_START = /^([ \t]*)(#{1,6}[ \t]+|[-*+][ \t]+\[[ xX]\][ \t]+|[-*+][ \t]+|\d+[.)][ \t]+)?/;
const WORD = /[\p{L}\p{N}]/u;

export const applyEdit = (text: string, { from, to, insert }: TextEdit): string =>
  text.slice(0, from) + insert + text.slice(to);

/**
 * What a formatting button changes. Pressing it again takes the formatting away.
 * `sample` is written, already selected, where there is nothing to format yet.
 */
export function formatMarkdown(
  text: string,
  selection: Selection,
  format: Format,
  sample: string,
): TextEdit {
  if (format === "link") return link(text, selection, sample);
  if (format === "bold") return wrap(text, selection, "**", sample);
  if (format === "italic") return wrap(text, selection, "*", sample);
  return startLines(text, selection, format);
}

type LineFormat = Exclude<Format, "bold" | "italic" | "link">;

function kindOf(sign: string): LineFormat | null {
  if (!sign) return null;
  if (sign.startsWith("#")) return "heading";
  if (/^\d/.test(sign)) return "numbers";
  return sign.includes("[") ? "checklist" : "bullets";
}

function startLines(text: string, { start, end }: Selection, format: LineFormat): TextEdit {
  const from = text.lastIndexOf("\n", start - 1) + 1;
  // A selection that stops right after a line break does not reach the next line.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const next = text.indexOf("\n", last);
  const to = next === -1 ? text.length : next;

  const lines = text.slice(from, to).split("\n").map((line) => {
    const [whole, indent = "", sign = ""] = LINE_START.exec(line) ?? [""];
    return { indent, sign, rest: line.slice(whole.length) };
  });
  const isEmpty = (line: (typeof lines)[number]) => !line.sign && !line.rest.trim();
  const only = lines.length === 1;
  const remove = lines.every((line) =>
    isEmpty(line) ? !only : kindOf(line.sign) === format,
  ) && !lines.every(isEmpty);

  // Follows the numbers of the line above.
  const above = /(?:^|\n)[ \t]*(\d+)[.)][ \t][^\n]*\n$/.exec(text.slice(0, from))?.[1];
  let number = Number(above ?? 0);
  const sign = () =>
    ({ heading: "## ", bullets: "- ", checklist: "- [ ] ", numbers: `${number}. ` })[format];

  const changed = lines.map((line) => {
    if (isEmpty(line) && !only) return line.indent + line.rest;
    if (remove) return line.indent + line.rest;
    number += 1;
    return line.indent + sign() + line.rest;
  });
  const insert = changed.join("\n");
  if (start !== end) {
    return { from, to, insert, selection: { start: from, end: from + insert.length } };
  }
  const caret = Math.max(from, start + insert.length - (to - from));
  return { from, to, insert, selection: { start: caret, end: caret } };
}

/** How many asterisks touch a position, before or after it. */
function asterisks(text: string, position: number, step: 1 | -1): number {
  let count = 0;
  for (let at = step === 1 ? position : position - 1; text[at] === "*"; at += step) count += 1;
  return count;
}

/** One asterisk is italic, two are bold and three are both. */
const has = (count: number, mark: string) => (mark === "**" ? count >= 2 : count % 2 === 1);

function wrap(text: string, selection: Selection, mark: string, sample: string): TextEdit {
  const { start, end } = tighten(text, selection);
  if (start === end) {
    const insert = mark + sample + mark;
    const first = start + mark.length;
    return {
      from: start,
      to: start,
      insert,
      selection: { start: first, end: first + sample.length },
    };
  }
  if (text.slice(start, end).includes("\n")) return wrapLines(text, start, end, mark);

  const size = mark.length;
  const outside = Math.min(asterisks(text, start, -1), asterisks(text, end, 1));
  if (has(outside, mark)) {
    const inner = text.slice(start, end);
    return {
      from: start - size,
      to: end + size,
      insert: inner,
      selection: { start: start - size, end: end - size },
    };
  }
  const chosen = text.slice(start, end);
  const inner = unwrapped(chosen, mark);
  if (inner !== null) {
    return {
      from: start,
      to: end,
      insert: inner,
      selection: { start, end: start + inner.length },
    };
  }
  return {
    from: start,
    to: end,
    insert: mark + chosen + mark,
    selection: { start: start + size, end: end + size },
  };
}

/** The text without the marks at its two ends, or null when it does not have them. */
function unwrapped(text: string, mark: string): string | null {
  const size = mark.length;
  const count = Math.min(asterisks(text, 0, 1), asterisks(text, text.length, -1));
  if (text.length <= size * 2 || !has(count, mark)) return null;
  return text.slice(size, -size);
}

/** Bold and italic do not cross lines, so each line gets its own marks, after its list sign. */
function wrapLines(text: string, start: number, end: number, mark: string): TextEdit {
  const lines = text.slice(start, end).split("\n").map((line) => {
    const lead = LINE_START.exec(line)?.[0] ?? "";
    const body = line.slice(lead.length).trimEnd();
    return { lead, body, tail: line.slice(lead.length + body.length) };
  });
  const remove = lines.every(({ body }) => !body || unwrapped(body, mark) !== null);
  const insert = lines
    .map(({ lead, body, tail }) => {
      if (!body) return lead + tail;
      const bare = unwrapped(body, mark);
      return lead + (remove ? bare : bare === null ? mark + body + mark : body) + tail;
    })
    .join("\n");
  return { from: start, to: end, insert, selection: { start, end: start + insert.length } };
}

/** Leaves out the spaces at the ends. With nothing selected, takes the word being written. */
function tighten(text: string, { start, end }: Selection): Selection {
  if (start === end) {
    while (start > 0 && WORD.test(text[start - 1] ?? "")) start -= 1;
    while (end < text.length && WORD.test(text[end] ?? "")) end += 1;
    return { start, end };
  }
  while (start < end && /\s/.test(text[start] ?? "")) start += 1;
  while (end > start && /\s/.test(text[end - 1] ?? "")) end -= 1;
  return { start, end };
}

function link(text: string, selection: Selection, sample: string): TextEdit {
  const { start, end } = tighten(text, selection);
  const chosen = text.slice(start, end);
  const isUrl = /^https?:\/\/\S+$/i.test(chosen);
  const name = isUrl || !chosen ? sample : chosen;
  const url = isUrl ? chosen : "https://";
  // Selects what is still missing: the name, or the address when the name is there.
  const first = start + (name === sample ? 1 : name.length + 3);
  const size = name === sample ? name.length : url.length;
  return {
    from: start,
    to: end,
    insert: `[${name}](${url})`,
    selection: { start: first, end: first + size },
  };
}
