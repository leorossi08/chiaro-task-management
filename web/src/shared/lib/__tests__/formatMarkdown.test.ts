import { describe, expect, it } from "vitest";
import { applyEdit, formatMarkdown, type Format } from "../formatMarkdown";

/** `|` marks the two ends of the selection, or the cursor when there is only one. */
function press(marked: string, format: Format): string {
  const start = marked.indexOf("|");
  const end = marked.lastIndexOf("|");
  const text = marked.replaceAll("|", "");
  const selection = { start, end: end === start ? start : end - 1 };
  const edit = formatMarkdown(text, selection, format, "texto");
  const next = applyEdit(text, edit);
  const { start: from, end: to } = edit.selection;
  return from === to
    ? `${next.slice(0, from)}|${next.slice(from)}`
    : `${next.slice(0, from)}|${next.slice(from, to)}|${next.slice(to)}`;
}

describe("formatting buttons", () => {
  it.each<[string, Format, string, string]>([
    ["marks the selection", "bold", "um |dois| três", "um **|dois|** três"],
    ["takes the mark away", "bold", "um **|dois|** três", "um |dois| três"],
    ["takes away marks that were selected", "bold", "|**dois**|", "|dois|"],
    ["leaves spaces outside", "italic", "um| dois |três", "um *|dois|* três"],
    ["takes the word around the cursor", "bold", "amanh|ã cedo", "**|amanhã|** cedo"],
    ["writes a sample when there is no text", "bold", "|", "**|texto|**"],
    ["adds italic to bold", "italic", "**|a|**", "***|a|***"],
    ["takes bold away and keeps italic", "bold", "***|a|***", "*|a|*"],
    ["takes italic away and keeps bold", "italic", "***|a|***", "**|a|**"],
    ["marks each line after its list sign", "bold", "|- a\n\n- b|", "|- **a**\n\n- **b**|"],
    ["unmarks each line", "bold", "|- **a**\n- **b**|", "|- a\n- b|"],
  ])("%s", (_name, format, before, after) => {
    expect(press(before, format)).toBe(after);
  });

  it.each<[string, Format, string, string]>([
    ["starts the line of the cursor", "heading", "a\nPla|no\nb", "a\n## Pla|no\nb"],
    ["takes the heading away", "heading", "## Pla|no", "Pla|no"],
    ["starts an empty line", "checklist", "a\n|", "a\n- [ ] |"],
    ["leaves an empty item", "checklist", "- [ ] |", "|"],
    ["covers every selected line", "bullets", "|a\n\nb|", "|- a\n\n- b|"],
    ["ignores a line only touched by the selection", "bullets", "|a\n|b", "|- a|\nb"],
    ["numbers the lines", "numbers", "|a\nb|", "|1. a\n2. b|"],
    ["follows the number above", "numbers", "1. a\n|b", "1. a\n2. |b"],
    ["changes one kind of list into another", "checklist", "|- a\n2. b|", "|- [ ] a\n- [ ] b|"],
    ["turns a checklist into a plain list", "bullets", "- [x] a|", "- a|"],
    ["keeps the indentation", "bullets", "  a|", "  - a|"],
    ["does not take bold for a list sign", "bullets", "**a**|", "- **a**|"],
  ])("%s", (_name, format, before, after) => {
    expect(press(before, format)).toBe(after);
  });

  it.each<[string, string, string]>([
    ["asks for the address of the selected text", "ver |site|", "ver [site](|https://|)"],
    ["asks for the name of a selected address", "|https://x.test|", "[|texto|](https://x.test)"],
    ["asks for the name first when there is nothing", "|", "[|texto|](https://)"],
  ])("link: %s", (_name, before, after) => {
    expect(press(before, "link")).toBe(after);
  });
});
