import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TaskStatus } from "../tasks/types";

const SWATCHES = [
  "#a855f7",
  "#3b82f6",
  "#22c55e",
  "#06b6d4",
  "#eab308",
  "#f97316",
  "#ec4899",
  "#71717a",
];

const DEFAULTS: Record<TaskStatus, string> = {
  todo: "#a855f7",
  doing: "#3b82f6",
  done: "#22c55e",
};

const DOT: Record<TaskStatus, string> = {
  todo: "bg-todo",
  doing: "bg-doing",
  done: "bg-done",
};

interface ColumnColorPickerProps {
  status: TaskStatus;
  label: string;
  /** Null while the column uses the theme default. */
  color: string | null;
  onChange: (color: string | null) => void;
}

export function ColumnColorPicker({ status, label, color, onChange }: ColumnColorPickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const title = t("projects.colorOf", { column: label });
  const selected = color ?? DEFAULTS[status];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function pick(next: string | null) {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div
      ref={rootRef}
      className="relative flex"
      onBlur={(event) => {
        // Null when nothing else took the focus, e.g. the browser's own colour dialog.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={title}
        aria-expanded={open}
        title={title}
        className="group -mx-2.5 inline-flex h-8 w-8 cursor-pointer touch-manipulation items-center justify-center focus-visible:outline-none sm:h-7"
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ring-line-strong ring-offset-2 ring-offset-bg transition-shadow group-hover:ring-2 group-focus-visible:ring-2 group-focus-visible:ring-fg group-aria-expanded:ring-2 ${DOT[status]}`}
        />
      </button>

      {open ? (
        <div
          role="group"
          aria-label={title}
          className="absolute left-0 top-full z-30 mt-1 flex w-max flex-col gap-3 rounded-[8px] border border-line-strong bg-surface p-3"
        >
          <div className="grid grid-cols-4 gap-3">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => pick(swatch)}
                aria-label={`${label}: ${swatch}`}
                aria-pressed={selected === swatch}
                style={{ backgroundColor: swatch }}
                className="h-7 w-7 cursor-pointer touch-manipulation rounded-full aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-fg"
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2 text-muted hover:text-fg">
              <CustomColorInput
                value={selected}
                label={t("projects.customColor", { column: label })}
                onCommit={onChange}
              />
              {t("projects.otherColor")}
            </label>
            {color ? (
              <button
                type="button"
                onClick={() => pick(null)}
                className="cursor-pointer text-muted hover:text-fg"
              >
                {t("projects.resetColor")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface CustomColorInputProps {
  value: string;
  label: string;
  onCommit: (color: string) => void;
}

/** Saves once when the colour dialog closes, not on every step of the drag. */
function CustomColorInput({ value, label, onCommit }: CustomColorInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingRef = useRef<string | null>(null);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    commitRef.current = onCommit;
  }, [onCommit]);

  useEffect(() => {
    const input = inputRef.current;
    const commit = () => {
      if (pendingRef.current) commitRef.current(pendingRef.current);
      pendingRef.current = null;
    };
    // React's onChange is the native "input" event, so "change" is attached by hand.
    input?.addEventListener("change", commit);
    return () => {
      input?.removeEventListener("change", commit);
      // The click that closes the dialog can also close this popover first.
      commit();
    };
  }, []);

  return (
    <input
      ref={inputRef}
      type="color"
      defaultValue={value}
      onInput={(event) => {
        pendingRef.current = event.currentTarget.value;
      }}
      aria-label={label}
      className="h-7 w-7 cursor-pointer rounded-[6px] border border-line bg-transparent"
    />
  );
}
