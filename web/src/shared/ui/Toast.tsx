import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "default" | "error";
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const { t } = useTranslation();

  if (!toast) return null;

  const isError = toast.tone === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-4 right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-auto sm:right-24 sm:bottom-12 z-50 flex items-center justify-between gap-3 rounded-[8px] border px-4 py-3 text-sm ${
        isError
          ? "border-[#7f1d1d] bg-[#0a0a0a] text-[#f87171]"
          : "border-[#262626] bg-[#0a0a0a] text-[#fafafa]"
      }`}
    >
      <span className="min-w-0 flex-1 truncate">{toast.text}</span>
      <div className="flex shrink-0 items-center gap-3">
        {toast.actionLabel && toast.onAction ? (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              onDismiss();
            }}
            className="font-mono text-xs uppercase tracking-wider text-[#fafafa] underline underline-offset-4 hover:text-[#d4d4d8] cursor-pointer py-1"
          >
            {toast.actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("common.dismissNotice")}
          className="inline-flex h-7 w-7 items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
