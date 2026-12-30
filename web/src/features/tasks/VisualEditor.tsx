import { Editor } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Check, Unlink } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { FORMATS, type Format } from "../../shared/lib/formatMarkdown";
import { ICONS, MAX_LENGTH, type MarkdownEditorProps } from "./editorShared";
import { sameMarkdown, tidyMarkdown } from "./markdownFidelity";

interface VisualEditorProps extends MarkdownEditorProps {
  /** The text has something this editor would lose, such as an image or HTML. */
  onUnsupported: () => void;
}

const BUTTON =
  "flex h-10 sm:h-8 flex-1 sm:flex-none sm:w-9 items-center justify-center rounded-[6px] transition-colors cursor-pointer touch-manipulation";

const ACTIVE: Record<Format, (editor: Editor) => boolean> = {
  heading: (editor) => editor.isActive("heading"),
  bold: (editor) => editor.isActive("bold"),
  italic: (editor) => editor.isActive("italic"),
  bullets: (editor) => editor.isActive("bulletList"),
  numbers: (editor) => editor.isActive("orderedList"),
  checklist: (editor) => editor.isActive("taskList"),
  link: (editor) => editor.isActive("link"),
};

/** An address as typed, or null when it must not be followed. */
function address(typed: string): string | null {
  const value = typed.trim();
  if (!value) return null;
  if (/^(https?:\/\/|mailto:)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  return `https://${value}`;
}

/** Task details edited as they will look, saved as Markdown. */
export default function VisualEditor({
  id,
  label,
  value,
  onChange,
  onUnsupported,
  rows,
  placeholder,
  autoFocus = false,
}: VisualEditorProps) {
  const { t } = useTranslation();
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  /** The last text this editor wrote or read. */
  const known = useRef<string | null>(null);
  const latest = useRef({ value, onChange, onUnsupported });
  latest.current = { value, onChange, onUnsupported };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ underline: false, link: { openOnClick: false } }),
      TaskList,
      TaskItem.configure({
        nested: true,
        a11y: { checkboxLabel: (node) => node.textContent || t("markdownEditor.formats.checklist") },
      }),
      TableKit,
      Placeholder.configure({ placeholder }),
      Markdown.configure({ markedOptions: { gfm: true } }),
    ],
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        class: "markdown focus:outline-none",
        style: `min-height: ${rows * 1.6}em`,
      },
    },
    onUpdate: ({ editor: current }) => {
      const next = tidyMarkdown(current.getMarkdown());
      // The editor also tidies up by itself. Only a change of meaning is a change.
      if (sameMarkdown(next, latest.current.value)) return;
      known.current = next;
      latest.current.onChange(next);
    },
  });

  // Reads a text that came from outside: the first one, or another task.
  useEffect(() => {
    function read() {
      if (value === known.current) return;
      known.current = value;
      editor
        .chain()
        // Undo must not go back to before the text was opened.
        .setMeta("addToHistory", false)
        .setContent(value, { contentType: "markdown", emitUpdate: false })
        .run();
      if (!sameMarkdown(value, tidyMarkdown(editor.getMarkdown()))) latest.current.onUnsupported();
      else if (autoFocus) editor.commands.focus("end");
    }
    // The editor only takes text once it is on the page, which may be a moment later.
    if (!editor.isDestroyed) read();
    else editor.on("mount", read);
    return () => void editor.off("mount", read);
  }, [editor, value, autoFocus]);

  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => FORMATS.filter((kind) => ACTIVE[kind](current)).join(" "),
  }).split(" ");

  function format(kind: Format) {
    if (kind === "link") {
      setLinkDraft((open) =>
        open === null ? String(editor.getAttributes("link").href ?? "") : null,
      );
      return;
    }
    const chain = editor.chain().focus();
    if (kind === "heading") {
      if (editor.isActive("heading")) chain.setParagraph().run();
      else chain.setHeading({ level: 2 }).run();
    } else if (kind === "bold") chain.toggleBold().run();
    else if (kind === "italic") chain.toggleItalic().run();
    else if (kind === "bullets") chain.toggleBulletList().run();
    else if (kind === "numbers") chain.toggleOrderedList().run();
    else chain.toggleTaskList().run();
  }

  function closeLink() {
    setLinkDraft(null);
    editor.commands.focus();
  }

  function applyLink() {
    const href = address(linkDraft ?? "");
    if (href) {
      const chain = editor.chain().focus().extendMarkRange("link");
      if (editor.state.selection.empty && !editor.isActive("link")) {
        chain
          .insertContent({
            type: "text",
            text: href.replace(/^(https?:\/\/|mailto:)/i, ""),
            marks: [{ type: "link", attrs: { href } }],
          })
          .run();
      } else chain.setLink({ href }).run();
    }
    closeLink();
  }

  function handleLinkKey(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      applyLink();
    } else if (event.key === "Escape") {
      // Only closes this field, not the whole window.
      event.preventDefault();
      event.stopPropagation();
      closeLink();
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span
        id={`${id}-label`}
        onClick={() => editor.commands.focus()}
        className="font-mono text-xs uppercase tracking-wider text-muted"
      >
        {label}
      </span>
      <div className="rounded-[8px] border border-line bg-surface transition-colors focus-within:border-fg">
        <div
          role="group"
          aria-label={t("markdownEditor.toolbar")}
          className="flex gap-1 border-b border-line p-1"
        >
          {FORMATS.map((kind) => {
            const Icon = ICONS[kind];
            const name = t(`markdownEditor.formats.${kind}`);
            return (
              <button
                key={kind}
                type="button"
                aria-label={name}
                aria-pressed={active.includes(kind)}
                title={name}
                // The text keeps its focus and, on a phone, the keyboard stays open.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => format(kind)}
                className={`${BUTTON} ${
                  active.includes(kind) ? "bg-fg text-bg" : "text-muted hover:bg-hover hover:text-fg"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </button>
            );
          })}
        </div>
        {linkDraft === null ? null : (
          <div className="flex gap-1 border-b border-line p-1">
            <input
              autoFocus
              value={linkDraft}
              onChange={(event) => setLinkDraft(event.target.value)}
              onKeyDown={handleLinkKey}
              aria-label={t("markdownEditor.linkAddress")}
              placeholder="https://"
              inputMode="url"
              className="min-w-0 flex-1 bg-transparent px-2 text-base sm:text-sm text-fg placeholder:text-subtle focus:outline-none"
            />
            <button
              type="button"
              onClick={applyLink}
              aria-label={t("markdownEditor.linkApply")}
              title={t("markdownEditor.linkApply")}
              className={`${BUTTON} !flex-none w-10 text-muted hover:bg-hover hover:text-fg`}
            >
              <Check className="h-4 w-4" aria-hidden />
            </button>
            {active.includes("link") ? (
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setLinkDraft(null);
                }}
                aria-label={t("markdownEditor.linkRemove")}
                title={t("markdownEditor.linkRemove")}
                className={`${BUTTON} !flex-none w-10 text-muted hover:bg-hover hover:text-fg`}
              >
                <Unlink className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>
        )}
        <EditorContent editor={editor} className="visual-editor px-3 py-2.5 text-fg" />
      </div>
      {value.length > MAX_LENGTH ? (
        <p role="alert" className="text-xs text-danger">
          {t("markdownEditor.tooLong", { max: MAX_LENGTH })}
        </p>
      ) : null}
    </div>
  );
}
