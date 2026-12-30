/**
 * What the visual editors of the site and of the app write, made the way a person would
 * type it. No imports: each side brings its own reader of Markdown.
 */

/** What the editor writes with more signs than needed, and the shorter way to write it. */
const NOISE = /&amp;|&lt;|&gt;|\\[_[\]]|\[(https?:\/\/[^\]\s]+)\]\(\1\)/g;
const PLAIN: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">" };

const shorter = (found: string, url: string | undefined) => url ?? PLAIN[found] ?? found.slice(1);

/** Turns a parser of Markdown into the two checks an editor needs. */
export function markdownChecks(parse: (markdown: string) => unknown) {
  /** What a text means, without how it was typed. */
  function meaning(markdown: string): string {
    return JSON.stringify(parse(markdown), (key, value: unknown) => {
      if (key === "position" || key === "spread") return undefined;
      if (key === "value" && typeof value === "string") return value.replace(/\s+/g, " ");
      return value;
    });
  }

  const sameMarkdown = (a: string, b: string): boolean => meaning(a) === meaning(b);

  /**
   * The text is also what the app and the cards show, so `R&D` must not be saved as
   * `R&amp;D`. A sign is only taken out when the text still means the same.
   */
  function tidyMarkdown(source: string): string {
    const text = source
      // Empty lines the editor writes as a space, and boxes with nothing beside them.
      .replace(/^&nbsp;$/gm, "")
      .replace(/^[ \t]*[-*+] \[[ xX]\][ \t]*(?:\n|$)/gm, "")
      .trim();
    const all = text.replace(NOISE, shorter);
    if (all === text || sameMarkdown(all, text)) return all;
    let result = text;
    // From the end, so the places found before stay where they were.
    for (const match of [...text.matchAll(NOISE)].reverse()) {
      const next =
        result.slice(0, match.index) +
        shorter(match[0], match[1]) +
        result.slice(match.index + match[0].length);
      if (sameMarkdown(next, result)) result = next;
    }
    return result;
  }

  return { sameMarkdown, tidyMarkdown };
}
