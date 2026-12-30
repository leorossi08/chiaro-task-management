import type { Definition, Nodes, Root, Table } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

/** The same reader as the site (remark), so both understand a text the same way. */
export function parseMarkdown(source: string): Root {
  try {
    return fromMarkdown(source, {
      extensions: [gfm()],
      mdastExtensions: [gfmFromMarkdown()],
    });
  } catch {
    // Thousands of signs in a row are too deep to read. The task must open all the same.
    return { type: "root", children: [{ type: "html", value: source }] };
  }
}

/** Addresses written apart from their links, as in `[site]: https://…`. The first one wins. */
export function definitionsOf(root: Root): Map<string, string> {
  const found = new Map<string, string>();
  const waiting: Nodes[] = [root];
  for (let node = waiting.pop(); node; node = waiting.pop()) {
    if (node.type === "definition") addDefinition(found, node);
    else if ("children" in node) waiting.push(...[...node.children].reverse());
  }
  return found;
}

function addDefinition(found: Map<string, string>, { identifier, url }: Definition) {
  if (!found.has(identifier)) found.set(identifier, url);
}

/** Only web and e-mail addresses open: a text must not start other apps or run scripts. */
export function safeUrl(url: string | undefined): string | null {
  return url && /^(?:https?:\/\/|mailto:)/i.test(url) ? url : null;
}

/** A line break in the text is only a space, as on the site. */
export const joinLines = (text: string) => text.replace(/[ \t]*\n[ \t]*/g, " ");

function textOf(node: Nodes): string {
  if ("value" in node) return node.value;
  if ("alt" in node && node.alt) return node.alt;
  return "children" in node ? node.children.map(textOf).join("") : "";
}

/** One width per column, from its longest text: React Native has no table layout. */
export function columnWidths(table: Table): number[] {
  const widths: number[] = [];
  for (const row of table.children) {
    row.children.forEach((cell, index) => {
      const width = Math.min(Math.max(textOf(cell).length * 9 + 24, 64), 240);
      widths[index] = Math.max(widths[index] ?? 0, width);
    });
  }
  return widths;
}
