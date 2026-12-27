import { useEffect } from "react";

interface ShortcutHandlers {
  onNewTask: () => void;
  onFocusSearch: () => void;
  onToggleSidebar: () => void;
  onToggleHelp: () => void;
  disabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function useKeyboardShortcuts({
  onNewTask,
  onFocusSearch,
  onToggleSidebar,
  onToggleHelp,
  disabled = false,
}: ShortcutHandlers) {
  useEffect(() => {
    if (disabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        onNewTask();
      } else if (event.key === "/") {
        event.preventDefault();
        onFocusSearch();
      } else if (event.key === "[") {
        event.preventDefault();
        onToggleSidebar();
      } else if (event.key === "?") {
        event.preventDefault();
        onToggleHelp();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNewTask, onFocusSearch, onToggleSidebar, onToggleHelp, disabled]);
}
