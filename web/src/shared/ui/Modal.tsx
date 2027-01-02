import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

let openModals = 0;
let lockedScrollY = 0;
let prevHtmlOverflow = "";
let prevBodyOverflow = "";
let cancelViewportRestore: (() => void) | null = null;

function restoreScrollPosition(y: number) {
  try {
    window.scrollTo(0, y);
  } catch {
    // Environments without scrolling (e.g. jsdom) can ignore this.
  }
}

/**
 * Mobile browsers (especially Firefox for Android and iOS Safari) can leave the
 * visual viewport shifted or clipped at the bottom after an input inside a
 * fixed modal closes the soft keyboard. Re-syncing once the keyboard settles
 * keeps fixed bottom bars and FABs visible.
 */
function scheduleViewportRestore(targetY: number) {
  cancelViewportRestore?.();

  let done = false;
  const sync = () => {
    if (!done) restoreScrollPosition(targetY);
  };

  const stop = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    window.visualViewport?.removeEventListener("resize", sync);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("wheel", stop);
    if (cancelViewportRestore === stop) cancelViewportRestore = null;
  };

  cancelViewportRestore = stop;
  sync();
  const frame = requestAnimationFrame(sync);
  window.visualViewport?.addEventListener("resize", sync);
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("wheel", stop, { passive: true });
  const timer = window.setTimeout(() => {
    sync();
    stop();
  }, 400);
}

function ModalContent({ title, onClose, children }: Omit<ModalProps, "open">) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useLayoutEffect(() => {
    cancelViewportRestore?.();
    if (openModals === 0) {
      lockedScrollY = window.scrollY;
      prevHtmlOverflow = document.documentElement.style.overflow;
      prevBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    }
    openModals += 1;
    const dialog = dialogRef.current;

    return () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && (!dialog || dialog.contains(active))) {
        active.blur();
      }
      openModals = Math.max(0, openModals - 1);
      if (openModals === 0) {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        scheduleViewportRestore(lockedScrollY);
      }
    };
  }, []);

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center overscroll-contain bg-black/80 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[14px] border-t border-line bg-surface sm:max-h-[min(85dvh,calc(100dvh-3rem))] sm:rounded-[8px] sm:border">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-2.5 sm:py-4">
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="inline-flex h-11 w-11 sm:h-7 sm:w-7 items-center justify-center rounded-[8px] text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-5 pb-safe sm:pb-5 thin-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Modal({ open, title, onClose, children }: ModalProps) {
  if (!open) return null;
  return (
    <ModalContent title={title} onClose={onClose}>
      {children}
    </ModalContent>
  );
}
