import type { List, ListItem, Nodes, PhrasingContent, Table } from "mdast";
import Square from "lucide-react-native/icons/square";
import SquareCheck from "lucide-react-native/icons/square-check";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  Linking,
  ScrollView,
  Text as NativeText,
  useWindowDimensions,
  View,
  type TextStyle,
} from "react-native";
import { FONTS, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { columnWidths, definitionsOf, joinLines, parseMarkdown, safeUrl } from "./parseMarkdown";

/** Deeper than this a text is no longer a note, and drawing it could crash the app. */
const MAX_DEPTH = 24;
const HEADING_SIZES = [22, 19, 17];

const Source = createContext({ text: "", definitions: new Map<string, string>() });

/** Task details with their formatting. HTML stays as plain text and images become links. */
export function Markdown({ source }: { source: string }) {
  const root = useMemo(() => parseMarkdown(source), [source]);
  const context = useMemo(() => ({ text: source, definitions: definitionsOf(root) }), [source, root]);
  return (
    <Source.Provider value={context}>
      <Blocks nodes={root.children} depth={0} />
    </Source.Provider>
  );
}

interface BlocksProps {
  nodes: Nodes[];
  depth: number;
  gap?: number;
  muted?: boolean;
}

function Blocks({ nodes, depth, gap = 12, muted }: BlocksProps) {
  return (
    <View style={{ gap }}>
      {nodes.map((node, index) => (
        <Block key={index} node={node} depth={depth} muted={muted} />
      ))}
    </View>
  );
}

function Block({ node, depth, muted }: { node: Nodes; depth: number; muted?: boolean }) {
  const colors = useColors();
  const { text } = useContext(Source);
  const color = muted ? "muted" : "fg";

  if (depth > MAX_DEPTH) {
    const { start, end } = node.position ?? {};
    return <Text color={color}>{text.slice(start?.offset, end?.offset)}</Text>;
  }
  switch (node.type) {
    case "paragraph":
      return (
        <Text color={color}>
          <Inline nodes={node.children} depth={depth + 1} />
        </Text>
      );
    case "heading":
      return (
        <Text
          role="heading"
          font="semibold"
          color={color}
          size={HEADING_SIZES[node.depth - 1] ?? 16}
        >
          <Inline nodes={node.children} depth={depth + 1} />
        </Text>
      );
    case "list":
      return <Items list={node} depth={depth + 1} muted={muted} />;
    case "blockquote":
      return (
        <View style={{ borderLeftWidth: 2, borderColor: colors.lineStrong, paddingLeft: 12 }}>
          <Blocks nodes={node.children} depth={depth + 1} muted />
        </View>
      );
    case "code":
      return (
        <ScrollView
          horizontal
          style={{ borderRadius: 8, backgroundColor: colors.hover }}
          contentContainerStyle={{ padding: 12 }}
        >
          <Text size={14} font="mono">
            {node.value}
          </Text>
        </ScrollView>
      );
    case "table":
      return <TableBlock table={node} depth={depth + 1} />;
    case "thematicBreak":
      return <View style={{ height: 1, backgroundColor: colors.line }} />;
    case "html":
      return <Text color={color}>{node.value}</Text>;
    case "footnoteDefinition":
      return (
        <Marked marker={<Text color="muted">[{node.label ?? node.identifier}]</Text>}>
          <Blocks nodes={node.children} depth={depth + 1} muted />
        </Marked>
      );
    default:
      return null;
  }
}

/** Something on the left and the content beside it, aligned on its own edge. */
function Marked({ marker, children }: { marker: ReactNode; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View style={{ minWidth: 18 }}>{marker}</View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Items({ list, depth, muted }: { list: List; depth: number; muted?: boolean }) {
  return (
    <View role="list" style={{ gap: list.spread ? 12 : 6 }}>
      {list.children.map((item, index) => (
        <View key={index} role="listitem">
          <Marked
            marker={
              <Marker item={item} number={list.ordered ? (list.start ?? 1) + index : undefined} />
            }
          >
            <Blocks nodes={item.children} depth={depth} gap={6} muted={muted} />
          </Marked>
        </View>
      ))}
    </View>
  );
}

function Marker({ item, number }: { item: ListItem; number?: number }) {
  const colors = useColors();
  if (typeof item.checked !== "boolean") {
    return <Text color="muted">{number === undefined ? "•" : `${number}.`}</Text>;
  }
  const Icon = item.checked ? SquareCheck : Square;
  return (
    <View role="checkbox" aria-checked={item.checked} aria-disabled style={{ paddingTop: 2 }}>
      <Icon size={18} color={item.checked ? colors.fg : colors.muted} />
    </View>
  );
}

function TableBlock({ table, depth }: { table: Table; depth: number }) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const widths = useMemo(() => columnWidths(table), [table]);
  return (
    <ScrollView horizontal>
      <View style={{ borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.line }}>
        {table.children.map((row, rowIndex) => (
          <View key={rowIndex} style={{ flexDirection: "row" }}>
            {widths.map((width, column) => (
              <View
                key={column}
                style={{
                  width: width * fontScale,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRightWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <Text
                  size={15}
                  font={rowIndex === 0 ? "semibold" : "regular"}
                  style={{ textAlign: table.align?.[column] ?? "left" }}
                >
                  <Inline nodes={row.children[column]?.children ?? []} depth={depth} />
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function Inline({ nodes, depth }: { nodes: PhrasingContent[]; depth: number }) {
  return nodes.map((node, index) => <Piece key={index} node={node} depth={depth} />);
}

/** Part of a line. It only says what changes: the size and the color come from the text around. */
function Piece({ node, depth }: { node: PhrasingContent; depth: number }) {
  const colors = useColors();
  const { text, definitions } = useContext(Source);

  if (depth > MAX_DEPTH) {
    return text.slice(node.position?.start.offset, node.position?.end.offset);
  }
  const styled = (children: PhrasingContent[], style: TextStyle) => (
    <NativeText style={style}>
      <Inline nodes={children} depth={depth + 1} />
    </NativeText>
  );
  switch (node.type) {
    case "text":
      return joinLines(node.value);
    case "html":
      return node.value;
    case "break":
      return "\n";
    case "strong":
      return styled(node.children, { fontFamily: FONTS.semibold });
    case "emphasis":
      return styled(node.children, { fontStyle: "italic" });
    case "delete":
      return styled(node.children, { textDecorationLine: "line-through" });
    case "inlineCode":
      return (
        <NativeText style={{ fontFamily: FONTS.mono, backgroundColor: colors.hover }}>
          {node.value}
        </NativeText>
      );
    case "link":
      return (
        <Address url={node.url}>
          <Inline nodes={node.children} depth={depth + 1} />
        </Address>
      );
    case "linkReference":
      return (
        <Address url={definitions.get(node.identifier)}>
          <Inline nodes={node.children} depth={depth + 1} />
        </Address>
      );
    // Images become links: opening a task must not call other sites.
    case "image":
      return <Address url={node.url}>{node.alt || node.url}</Address>;
    case "imageReference":
      return (
        <Address url={definitions.get(node.identifier)}>{node.alt || node.identifier}</Address>
      );
    case "footnoteReference":
      return `[${node.label ?? node.identifier}]`;
    default:
      return null;
  }
}

function Address({ url, children }: { url: string | undefined; children: ReactNode }) {
  const safe = safeUrl(url);
  if (!safe) return children;
  return (
    <NativeText
      role="link"
      style={{ textDecorationLine: "underline" }}
      // Without an app for the address, there is nothing to open.
      onPress={() => void Linking.openURL(safe).catch(() => {})}
    >
      {children}
    </NativeText>
  );
}
