import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import type { MarkdownEditorProps } from "./editorShared";
import { RawMarkdownEditor } from "./RawMarkdownEditor";

// Loaded on first use, to keep the initial download small.
const VisualEditor = lazy(() =>
  import("./VisualEditor").catch(() => ({ default: Unavailable })),
);

function Unavailable(props: MarkdownEditorProps & { onUnsupported: () => void }) {
  return <RawMarkdownEditor {...props} />;
}

/** Field for task details. It shows the text already formatted and saves it as Markdown. */
export function MarkdownEditor(props: MarkdownEditorProps) {
  const { t } = useTranslation();
  const [unsupported, setUnsupported] = useState(false);

  if (unsupported) {
    return (
      <div className="flex flex-col gap-1.5">
        <RawMarkdownEditor {...props} />
        <p role="status" className="text-xs text-muted">
          {t("markdownEditor.unsupported")}
        </p>
      </div>
    );
  }
  return (
    <Suspense fallback={<p className="text-sm text-muted">{t("common.loading")}</p>}>
      <VisualEditor {...props} onUnsupported={() => setUnsupported(true)} />
    </Suspense>
  );
}
