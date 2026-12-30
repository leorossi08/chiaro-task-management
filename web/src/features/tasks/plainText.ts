/** Markdown without its symbols, for the two-line preview on a card. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*/g, " ")
    .replace(/^[ \t]*\|?[ \t:|-]*-{3,}[ \t:|-]*$/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+](?: \[[ xX]\])?|\d+\.)\s+/gm, "")
    .replace(/[*`~|]+/g, "")
    .replace(/\\([_[\]<>#-])/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
