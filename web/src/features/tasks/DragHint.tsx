import { useState } from "react";
import { useTranslation } from "react-i18next";
import { oneColumn } from "./oneColumn";

const KEY = "chiaro.dragHint.seen";

function wasSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    // Without storage it would come back on every visit.
    return true;
  }
}

/** Whether to still teach dragging, and how to stop: once per browser. */
export function useDragHint() {
  const [visible, setVisible] = useState(() => !wasSeen());
  function dismiss() {
    if (!visible) return;
    setVisible(false);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // Nothing to keep it in.
    }
  }
  return { visible, dismiss };
}

/** A balloon under the first card. It lies over the list, so nothing moves when it leaves. */
export function DragHint({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation();
  const touch = window.matchMedia?.("(pointer: coarse)").matches;
  const text = oneColumn() ? "phone" : touch ? "touch" : "mouse";
  return (
    <div
      role="tooltip"
      className="absolute inset-x-0 top-full z-20 mt-2 rounded-[8px] bg-fg p-3 text-bg shadow-lg"
    >
      <span aria-hidden className="absolute -top-1 left-6 h-2 w-2 rotate-45 bg-fg" />
      <p className="text-xs leading-relaxed">{t(`tasks.dragHint.${text}`)}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-1 -mb-1 ml-auto flex h-9 sm:h-7 items-center rounded-[6px] px-2 font-mono text-xs font-medium underline underline-offset-4 cursor-pointer touch-manipulation"
      >
        {t("tasks.dragHint.dismiss")}
      </button>
    </div>
  );
}
