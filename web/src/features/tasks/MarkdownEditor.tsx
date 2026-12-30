import {
  Bold,
  Heading,
  Italic,
  Link,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
} from "lucide-react";
import { lazy, Suspense, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { applyEdit, FORMATS, formatMarkdown, type Format } from "../../shared/lib/formatMarkdown";
import { Textarea } from "../../shared/ui/Textarea";

// Loaded on first use, to keep the initial download small.
const Markdown = lazy(() => import("./Markdown"));

const MAX_LENGTH = 10000;

const ICONS: Record<Format, LucideIcon> = {
  heading: Heading,
  bold: Bold,
  italic: Italic,
  bullets: List,
  numbers: ListOrdered,
  checklist: ListChecks,
  link: Link,
};

interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
  placeholder: string;
  autoFocus?: boolean;
}

/** Markdown field that switches between the raw text and how it will look, with buttons to format. */
export function MarkdownEditor({ id, label, value, onChange, ...rest }: MarkdownEditorProps) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);

  function showRaw() {
    // The field can only take focus once it is visible again.
    flushSync(() => setPreview(false));
    textarea.current?.focus();
  }

  function format(kind: Format) {
    const field = textarea.current;
    if (!field) return;
    const selection = { start: field.selectionStart, end: field.selectionEnd };
    const edit = formatMarkdown(value, selection, kind, t("markdownEditor.sample"));
    const next = applyEdit(value, edit);
    if (next.length > MAX_LENGTH) return;
    field.focus();
    field.setSelectionRange(edit.from, edit.to);
    // Old, but the only way to change a field and keep Ctrl+Z working.
    const typed = edit.insert
      ? document.execCommand?.("insertText", false, edit.insert)
      : document.execCommand?.("delete");
    if (!typed || field.value !== next) flushSync(() => onChange(next));
    field.setSelectionRange(edit.selection.start, edit.selection.end);
  }

  function handleShortcut(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    const kind = ({ b: "bold", i: "italic" } as const)[event.key.toLowerCase()];
    if (!kind) return;
    event.preventDefault();
    format(kind);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-mono text-xs uppercase tracking-wider text-muted">
          {label}
        </label>
        <div
          role="group"
          aria-label={t("markdownEditor.mode")}
          className="flex gap-1 rounded-[8px] border border-line p-0.5"
        >
          {[false, true].map((mode) => (
            <button
              key={String(mode)}
              type="button"
              aria-pressed={preview === mode}
              onClick={mode ? () => setPreview(true) : showRaw}
              className={`h-9 sm:h-7 rounded-[6px] px-2.5 font-mono text-xs transition-colors cursor-pointer touch-manipulation ${
                preview === mode ? "bg-fg font-medium text-bg" : "text-muted hover:text-fg"
              }`}
            >
              {t(mode ? "markdownEditor.preview" : "markdownEditor.raw")}
            </button>
          ))}
        </div>
      </div>
      {/* Both share one grid cell: the field keeps its size, cursor and undo history. */}
      <div className="grid *:col-start-1 *:row-start-1 *:min-w-0">
        <div className={`flex flex-col gap-1.5 ${preview ? "invisible" : ""}`}>
          <div role="group" aria-label={t("markdownEditor.toolbar")} className="flex gap-1">
            {FORMATS.map((kind) => {
              const Icon = ICONS[kind];
              const name = t(`markdownEditor.formats.${kind}`);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-label={name}
                  title={name}
                  // The field keeps its focus and, on a phone, the keyboard stays open.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => format(kind)}
                  className="flex h-10 sm:h-8 flex-1 sm:flex-none sm:w-9 items-center justify-center rounded-[6px] text-muted transition-colors hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              );
            })}
          </div>
          <Textarea
            ref={textarea}
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            maxLength={MAX_LENGTH}
            onKeyDown={handleShortcut}
            className="block font-mono"
            {...rest}
          />
          <p className="text-xs text-subtle">{t("markdownEditor.hint")}</p>
        </div>
        {preview ? (
          <div
            data-testid="markdown-live-preview"
            className="rounded-[8px] border border-line bg-surface p-3"
          >
            {value.trim() ? (
              <Suspense fallback={<p className="text-sm text-muted">{t("common.loading")}</p>}>
                <Markdown source={value} />
              </Suspense>
            ) : (
              <p className="text-sm text-subtle">{t("markdownEditor.empty")}</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
