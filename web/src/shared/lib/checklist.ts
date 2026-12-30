/** A list item with a box, outside of code. Without text after it, it is not one. */
const ITEM = /^[ \t]*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]+\[([ xX])\][ \t]+\S/;
const FENCE = /^[ \t]*(`{3,}|~{3,})/;

/** How many boxes of a text are ticked. */
export function checklistProgress(markdown: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  let fence = "";
  for (const line of markdown.split("\n")) {
    const mark = FENCE.exec(line)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = "";
    }
    const box = fence ? null : ITEM.exec(line);
    if (!box) continue;
    total += 1;
    if (box[1] !== " ") done += 1;
  }
  return { done, total };
}

/** The text with the box of the item that starts at `offset` ticked or cleared. */
export function toggleChecklistItem(markdown: string, offset: number): string {
  const box = /\[([ xX])\]/g;
  box.lastIndex = offset;
  const found = box.exec(markdown);
  if (!found) return markdown;
  const next = found[1] === " " ? "[x]" : "[ ]";
  return markdown.slice(0, found.index) + next + markdown.slice(found.index + found[0].length);
}

/** Every box cleared: two texts that only differ in ticks become the same. */
export const clearChecklist = (markdown: string): string =>
  markdown.replace(/^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d+[.)])[ \t]+)\[[xX]\]/gm, "$1[ ]");
