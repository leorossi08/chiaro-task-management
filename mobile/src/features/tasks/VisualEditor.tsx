"use dom";

// A page inside the app, built into it: it opens without internet. It uses the same editor
// as the site, so both write the same Markdown.
import { Editor } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { markdownChecks } from "@web/shared/lib/tidyMarkdown";
import { useDOMImperativeHandle, type DOMImperativeFactory, type DOMProps } from "expo/dom";
import type { JSONValue } from "expo/build/dom/dom.types";
import { useEffect, useRef, type Ref } from "react";
import { parseMarkdown } from "./parseMarkdown";

const { sameMarkdown, tidyMarkdown } = markdownChecks(parseMarkdown);

export interface VisualEditorRef extends DOMImperativeFactory {
  /** The name of a button of the toolbar. */
  format: (...args: JSONValue[]) => void;
  /** The address of the link. An empty one takes the link away. */
  setLink: (...args: JSONValue[]) => void;
}

interface VisualEditorProps {
  ref?: Ref<VisualEditorRef>;
  markdown: string;
  /** Changes when the text came from outside and must be read again. */
  revision: number;
  label: string;
  placeholder: string;
  checklistLabel: string;
  colors: Record<"fg" | "muted" | "subtle" | "line" | "hover" | "surface", string>;
  fontSize: number;
  onChange: (markdown: string) => Promise<void>;
  onState: (formats: string[], href: string) => Promise<void>;
  onHeight: (height: number) => Promise<void>;
  onFocusChange: (focused: boolean) => Promise<void>;
  /** The text has something this editor would lose, such as an image or HTML. */
  onUnsupported: () => Promise<void>;
  dom?: DOMProps;
}

const NODES: Record<string, string> = {
  heading: "heading",
  bold: "bold",
  italic: "italic",
  bullets: "bulletList",
  numbers: "orderedList",
  checklist: "taskList",
  link: "link",
};

function run(editor: Editor, kind: string) {
  const chain = editor.chain().focus();
  if (kind === "heading") {
    if (editor.isActive("heading")) chain.setParagraph().run();
    else chain.setHeading({ level: 2 }).run();
  } else if (kind === "bold") chain.toggleBold().run();
  else if (kind === "italic") chain.toggleItalic().run();
  else if (kind === "bullets") chain.toggleBulletList().run();
  else if (kind === "numbers") chain.toggleOrderedList().run();
  else if (kind === "checklist") chain.toggleTaskList().run();
}

function link(editor: Editor, href: string) {
  const chain = editor.chain().focus().extendMarkRange("link");
  if (!href) chain.unsetLink().run();
  else if (editor.state.selection.empty && !editor.isActive("link")) {
    const text = href.replace(/^(https?:\/\/|mailto:)/i, "");
    chain.insertContent({ type: "text", text, marks: [{ type: "link", attrs: { href } }] }).run();
  } else chain.setLink({ href }).run();
}

export default function VisualEditor(props: VisualEditorProps) {
  const { markdown, revision, colors, fontSize } = props;
  const latest = useRef(props);
  latest.current = props;
  /** The last text written or read here. */
  const current = useRef(markdown);
  const box = useRef<HTMLDivElement>(null);

  function report(editor: Editor) {
    const formats = Object.keys(NODES).filter((kind) => editor.isActive(NODES[kind]!));
    void latest.current.onState(formats, String(editor.getAttributes("link").href ?? ""));
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ underline: false, link: { openOnClick: false } }),
      TaskList,
      TaskItem.configure({
        nested: true,
        a11y: { checkboxLabel: (node) => node.textContent || latest.current.checklistLabel },
      }),
      TableKit,
      Placeholder.configure({ placeholder: props.placeholder }),
      Markdown.configure({ markedOptions: { gfm: true } }),
    ],
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": props.label },
    },
    onUpdate: ({ editor: changed }) => {
      const next = tidyMarkdown(changed.getMarkdown());
      if (sameMarkdown(next, current.current)) return;
      current.current = next;
      void latest.current.onChange(next);
    },
    onTransaction: ({ editor: changed }) => report(changed),
    onFocus: () => void latest.current.onFocusChange(true),
    onBlur: () => void latest.current.onFocusChange(false),
  });

  useEffect(() => {
    function read() {
      const source = latest.current.markdown;
      current.current = source;
      editor
        .chain()
        // Undo must not go back to before the text was opened.
        .setMeta("addToHistory", false)
        .setContent(source, { contentType: "markdown", emitUpdate: false })
        .run();
      if (!sameMarkdown(source, tidyMarkdown(editor.getMarkdown()))) {
        void latest.current.onUnsupported();
      }
    }
    // The editor only takes text once it is on the page.
    if (!editor.isDestroyed) read();
    else editor.on("mount", read);
    return () => void editor.off("mount", read);
  }, [editor, revision]);

  // The box of the app grows with the text.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const watcher = new ResizeObserver(() => void latest.current.onHeight(element.offsetHeight));
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  useDOMImperativeHandle(
    props.ref!,
    () => ({
      format: (kind: JSONValue) => run(editor, String(kind)),
      setLink: (href: JSONValue) => link(editor, String(href)),
    }),
    [editor],
  );

  return (
    <div ref={box} className="chiaro-editor" style={{ color: colors.fg, fontSize }}>
      <style>{css(colors)}</style>
      <EditorContent editor={editor} />
    </div>
  );
}

/** Inside the APK, where the widget's fonts are copied (app.json). Elsewhere, the fallback. */
const FONTS = "file:///android_asset/fonts";

/** The same looks as the details on the site (web/src/index.css). */
function css(colors: VisualEditorProps["colors"]): string {
  return `
@font-face { font-family: ChiaroInter; src: url("${FONTS}/Inter-Regular.otf"); font-weight: 400; }
@font-face { font-family: ChiaroInter; src: url("${FONTS}/Inter-SemiBold.otf"); font-weight: 600 700; }
html, body { margin: 0; background: transparent; }
.chiaro-editor { font-family: ChiaroInter, Inter-Regular, sans-serif; line-height: 1.5; overflow-wrap: anywhere; }
.chiaro-editor .ProseMirror { outline: none; padding: 12px 14px; min-height: 112px; }
.chiaro-editor p, .chiaro-editor h1, .chiaro-editor h2, .chiaro-editor h3, .chiaro-editor h4 { margin: 0; }
.chiaro-editor .ProseMirror > * + * { margin-top: 0.75em; }
.chiaro-editor h1, .chiaro-editor h2, .chiaro-editor h3, .chiaro-editor h4 { font-weight: 600; line-height: 1.3; }
.chiaro-editor h1 { font-size: 1.375em; }
.chiaro-editor h2 { font-size: 1.2em; }
.chiaro-editor h3, .chiaro-editor h4 { font-size: 1.05em; }
.chiaro-editor ul, .chiaro-editor ol { margin: 0; padding-left: 1.25em; }
.chiaro-editor ul[data-type="taskList"] { list-style: none; padding-left: 0; }
.chiaro-editor ul[data-type="taskList"] li { display: flex; gap: 0.6em; }
.chiaro-editor ul[data-type="taskList"] input { appearance: none; width: 1.15em; height: 1.15em; margin: 0.15em 0 0; border: 2px solid ${colors.muted}; border-radius: 4px; position: relative; }
.chiaro-editor ul[data-type="taskList"] input:checked { background: ${colors.fg}; border-color: ${colors.fg}; }
.chiaro-editor ul[data-type="taskList"] input:checked::after { content: ""; position: absolute; left: 0.3em; top: 0.08em; width: 0.28em; height: 0.6em; border: solid ${colors.surface}; border-width: 0 2px 2px 0; transform: rotate(45deg); }
.chiaro-editor ul[data-type="taskList"] li > div { flex: 1; min-width: 0; }
.chiaro-editor li[data-checked="true"] > div > p { color: ${colors.muted}; text-decoration: line-through; }
.chiaro-editor a { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
.chiaro-editor code { background: ${colors.hover}; border-radius: 4px; padding: 0.1em 0.3em; }
.chiaro-editor pre { background: ${colors.hover}; border-radius: 8px; padding: 0.75em; overflow-x: auto; }
.chiaro-editor pre code { padding: 0; }
.chiaro-editor blockquote { margin: 0; border-left: 2px solid ${colors.line}; padding-left: 0.75em; color: ${colors.muted}; }
.chiaro-editor table { border-collapse: collapse; width: 100%; }
.chiaro-editor th, .chiaro-editor td { border: 1px solid ${colors.line}; padding: 0.3em 0.6em; text-align: left; }
.chiaro-editor hr { border: 0; border-top: 1px solid ${colors.line}; }
.chiaro-editor .is-editor-empty:first-child::before { content: attr(data-placeholder); float: left; height: 0; pointer-events: none; color: ${colors.subtle}; }
`;
}
