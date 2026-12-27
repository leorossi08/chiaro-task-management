import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[14px] border-t border-[#262626] bg-[#0a0a0a] sm:max-h-[85dvh] sm:rounded-[8px] sm:border">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#262626] sm:hidden" />
        <div className="flex shrink-0 items-center justify-between border-b border-[#262626] px-5 py-3.5 sm:py-4">
          <h2 className="text-base font-semibold text-[#fafafa]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="inline-flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-[8px] text-[#a1a1aa] hover:bg-[#141414] hover:text-[#fafafa] cursor-pointer touch-manipulation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 pb-safe sm:pb-5 thin-scrollbar">{children}</div>
      </div>
    </div>
  );
}
