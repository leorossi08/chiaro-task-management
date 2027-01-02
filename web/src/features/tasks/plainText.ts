/** Above this, an address takes the whole preview and says little. */
const LONG_URL = 30;

/** Only the site of a long address. The whole link stays in the details and in the form. */
function shortenUrl(url: string): string {
  // The punctuation after an address belongs to the sentence.
  const end = /[.,;:!?)\]*_~]*$/.exec(url)![0];
  const address = url.slice(0, url.length - end.length);
  if (address.length <= LONG_URL) return url;
  try {
    const full = address.startsWith("www.") ? `https://${address}` : address;
    return new URL(full.replace(/\\/g, "")).hostname.replace(/^www\./, "") + end;
  } catch {
    return url;
  }
}

/** Markdown without its symbols, for the two-line preview on a card. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/```[^\n]*/g, " ")
    .replace(/^[ \t]*\|?[ \t:|-]*-{3,}[ \t:|-]*$/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<((?:https?:\/\/|www\.)[^\s>]+)>/g, "$1")
    .replace(/(?:https?:\/\/|\bwww\.)[^\s<>"`|]+/g, shortenUrl)
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+](?: \[[ xX]\])?|\d+\.)\s+/gm, "")
    .replace(/[*`~|]+/g, "")
    .replace(/\\([_[\]<>#-])/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
