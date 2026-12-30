import type { Table } from "mdast";
import { expect, it } from "vitest";
import { columnWidths, definitionsOf, joinLines, parseMarkdown, safeUrl } from "./parseMarkdown";

it("reads checklists, tables and loose addresses, as the site does", () => {
  const root = parseMarkdown("- [x] feito\n- [ ] falta\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\nhttps://x.test");
  expect(root.children.map((node) => node.type)).toEqual(["list", "table", "paragraph"]);
  expect(root.children[0]).toMatchObject({ children: [{ checked: true }, { checked: false }] });
  expect(root.children[2]).toMatchObject({ children: [{ type: "link", url: "https://x.test" }] });
});

it("finds the address of a link written apart, and keeps the first", () => {
  const root = parseMarkdown("[a][site]\n\n[site]: https://a.test\n\n> [site]: https://b.test");
  expect(definitionsOf(root).get("site")).toBe("https://a.test");
});

it("opens only web and e-mail addresses", () => {
  expect(safeUrl("https://x.test")).toBe("https://x.test");
  expect(safeUrl("mailto:a@x.test")).toBe("mailto:a@x.test");
  for (const url of ["javascript:alert(1)", "intent://x#Intent;end", "file:///x", "tel:1", "/x", "", undefined]) {
    expect(safeUrl(url)).toBeNull();
  }
});

it("treats a line break inside a paragraph as a space", () => {
  expect(joinLines("uma\n  linha")).toBe("uma linha");
});

it("gives each column the width of its longest text, within limits", () => {
  const table = parseMarkdown(`| a | dez letras |\n| - | - |\n| ${"x".repeat(99)} | b |`).children[0];
  expect(columnWidths(table as Table)).toEqual([240, 114]);
});

it("shows a text that is too deep to read as it was written", () => {
  const source = ">".repeat(10000);
  expect(parseMarkdown(source).children).toEqual([{ type: "html", value: source }]);
});
