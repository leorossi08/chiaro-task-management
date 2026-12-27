import { X } from "lucide-react";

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
  if (!toast) return null;

  const isError = toast.tone === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-[8px] border px-4 py-3 text-sm ${
        isError
          ? "border-[#7f1d1d] bg-[#0a0a0a] text-[#f87171]"
          : "border-[#262626] bg-[#0a0a0a] text-[#fafafa]"
      }`}
    >
      <span>{toast.text}</span>
      {toast.actionLabel && toast.onAction ? (
        <button
          type="button"
          onClick={() => {
            toast.onAction?.();
            onDismiss();
          }}
          className="font-mono text-xs uppercase tracking-wider text-[#fafafa] underline underline-offset-4 hover:text-[#d4d4d8] cursor-pointer"
        >
          {toast.actionLabel}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dispensar aviso"
        className="text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
