import { lazy, Suspense, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import { Textarea } from "../../shared/ui/Textarea";

// Loaded on first use, to keep the initial download small.
const Markdown = lazy(() => import("./Markdown"));

interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
  placeholder: string;
  autoFocus?: boolean;
}

/** Markdown field that switches between the raw text and how it will look. */
export function MarkdownEditor({ id, label, value, onChange, ...rest }: MarkdownEditorProps) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);

  function showRaw() {
    // The field can only take focus once it is visible again.
    flushSync(() => setPreview(false));
    textarea.current?.focus();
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
        <div className={preview ? "invisible" : undefined}>
          <Textarea
            ref={textarea}
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            maxLength={10000}
            className="block font-mono"
            {...rest}
          />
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
