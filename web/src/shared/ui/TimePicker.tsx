import { ChevronDown, ChevronUp, Clock, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { getActiveLanguage } from "../i18n";

export type TimeFormat = "24h" | "12h";

const FORMAT_KEY = "chiaro.timeFormat";
const DRAG_STEP_PX = 26;

function readSavedFormat(): TimeFormat {
  try {
    const saved = window.localStorage.getItem(FORMAT_KEY);
    if (saved === "24h" || saved === "12h") return saved;
  } catch {
    // Ignore storage failures and fall back to locale default.
  }
  return getActiveLanguage() === "en-US" ? "12h" : "24h";
}

function saveFormat(format: TimeFormat) {
  try {
    window.localStorage.setItem(FORMAT_KEY, format);
  } catch {
    // Format still updates in memory.
  }
}

export function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function to24hString(hour: number, minute: number): string {
  return `${pad2(((hour % 24) + 24) % 24)}:${pad2(((minute % 60) + 60) % 60)}`;
}

export function formatDisplayTime(value: string, format: TimeFormat): string {
  const parsed = parseTime(value);
  if (!parsed) return "";
  if (format === "24h") return `${pad2(parsed.hour)}:${pad2(parsed.minute)}`;
  const period = parsed.hour >= 12 ? "PM" : "AM";
  const h12 = parsed.hour % 12 || 12;
  return `${pad2(h12)}:${pad2(parsed.minute)} ${period}`;
}

function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

interface WheelColumnProps {
  label: string;
  increaseLabel: string;
  decreaseLabel: string;
  value: number;
  count: number;
  displayOffset?: number;
  onChange: (next: number) => void;
}

function WheelColumn({
  label,
  increaseLabel,
  decreaseLabel,
  value,
  count,
  displayOffset = 0,
  onChange,
}: WheelColumnProps) {
  const drag = useRef<{ id: number; lastY: number; acc: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const step = (delta: number) => onChange(wrap(value + delta, count));
  const prev = wrap(value - 1, count);
  const next = wrap(value + 1, count);
  const fmt = (n: number) => pad2(n + displayOffset);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (!Number.isFinite(event.clientY)) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, lastY: event.clientY, acc: 0 };
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || event.pointerId !== state.id || !Number.isFinite(event.clientY)) return;
    const dy = event.clientY - state.lastY;
    state.lastY = event.clientY;
    state.acc += dy;
    // Dragging up moves to the next number, like an alarm clock drum.
    const steps = Math.trunc(-state.acc / DRAG_STEP_PX);
    if (steps !== 0) {
      state.acc += steps * DRAG_STEP_PX;
      step(steps);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) {
      drag.current = null;
      setDragging(false);
    }
  }

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaY) < 4) return;
    event.preventDefault();
    step(event.deltaY > 0 ? 1 : -1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      step(-1);
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-mono text-[10px] uppercase tracking-wider text-muted">{label}</span>
      <button
        type="button"
        aria-label={increaseLabel}
        onClick={() => step(1)}
        className="inline-flex h-9 w-16 sm:h-8 sm:w-14 items-center justify-center rounded-[8px] border border-line bg-bg text-muted hover:border-fg hover:text-fg cursor-pointer touch-manipulation"
      >
        <ChevronUp className="h-4 w-4" />
      </button>

      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={displayOffset}
        aria-valuemax={count - 1 + displayOffset}
        aria-valuenow={value + displayOffset}
        aria-valuetext={fmt(value)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className={`flex w-16 sm:w-14 flex-col items-center justify-center rounded-[10px] border bg-bg py-1.5 select-none touch-none focus:outline-none focus:border-fg ${
          dragging ? "cursor-grabbing border-fg" : "cursor-grab border-line"
        }`}
      >
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => step(-1)}
          className="font-mono text-xs tabular-nums text-subtle hover:text-muted leading-5 cursor-pointer"
        >
          {fmt(prev)}
        </button>
        <span className="my-0.5 rounded-[6px] bg-surface px-2 py-0.5 font-mono text-2xl font-semibold tabular-nums text-fg leading-8">
          {fmt(value)}
        </span>
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => step(1)}
          className="font-mono text-xs tabular-nums text-subtle hover:text-muted leading-5 cursor-pointer"
        >
          {fmt(next)}
        </button>
      </div>

      <button
        type="button"
        aria-label={decreaseLabel}
        onClick={() => step(-1)}
        className="inline-flex h-9 w-16 sm:h-8 sm:w-14 items-center justify-center rounded-[8px] border border-line bg-bg text-muted hover:border-fg hover:text-fg cursor-pointer touch-manipulation"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  );
}

export interface TimePickerProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  disabled?: boolean;
  clearable?: boolean;
  defaultOpen?: boolean;
  onChange: (value: string) => void;
}

/**
 * Alarm-style time picker with 24h / AM-PM toggle, increment/decrement arrows,
 * mouse wheel, and vertical drag — never opens a numeric text keyboard on mobile.
 */
export function TimePicker({
  id,
  label,
  ariaLabel,
  value,
  disabled = false,
  clearable = true,
  defaultOpen = false,
  onChange,
}: TimePickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  const [format, setFormat] = useState<TimeFormat>(readSavedFormat);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseTime(value);
  const hour24 = parsed?.hour ?? 9;
  const minute = parsed?.minute ?? 0;
  const isPm = hour24 >= 12;
  const hour12Index = (hour24 % 12 === 0 ? 12 : hour24 % 12) - 1; // 0..11 displayed as 01..12

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (!open || defaultOpen) return;
    function onDocPointerDown(event: globalThis.PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onDocPointerDown);
    return () => document.removeEventListener("pointerdown", onDocPointerDown);
  }, [open, defaultOpen]);

  function selectFormat(next: TimeFormat) {
    setFormat(next);
    saveFormat(next);
  }

  function updateHour24(nextHour: number) {
    onChange(to24hString(nextHour, minute));
  }

  function updateHour12(nextIndex: number) {
    const h12 = nextIndex + 1; // 1..12
    const nextHour24 = (h12 % 12) + (isPm ? 12 : 0);
    onChange(to24hString(nextHour24, minute));
  }

  function updateMinute(nextMinute: number) {
    onChange(to24hString(hour24, nextMinute));
  }

  function setPeriod(nextPm: boolean) {
    if (nextPm === isPm) return;
    onChange(to24hString(nextPm ? hour24 + 12 : hour24 - 12, minute));
  }

  function toggleOpen() {
    if (disabled) return;
    if (!open && !parsed) {
      onChange(to24hString(hour24, minute));
    }
    setOpen((prev) => !prev);
  }

  const display = formatDisplayTime(value, format);
  const accessibleName = ariaLabel ?? label ?? t("timePicker.choose");

  return (
    <div ref={containerRef} className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="font-mono text-xs uppercase tracking-wider text-muted"
        >
          {label}
        </label>
      ) : null}

      {!defaultOpen ? (
        <div className="flex items-center gap-1.5">
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={label ? undefined : accessibleName}
            aria-expanded={open}
            onClick={toggleOpen}
            className="flex h-11 sm:h-9 w-full items-center justify-between rounded-[8px] border border-line bg-surface px-3 text-left text-base sm:text-sm text-fg transition-colors hover:border-faint focus:border-fg focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer touch-manipulation"
          >
            <span className={display ? "font-mono tabular-nums text-fg" : "text-subtle"}>
              {display || t("timePicker.placeholder")}
            </span>
            <Clock className="h-4 w-4 shrink-0 text-muted" />
          </button>
          {clearable && display && !disabled ? (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              aria-label={t("timePicker.clear")}
              title={t("timePicker.clear")}
              className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface text-muted hover:border-fg hover:text-fg cursor-pointer touch-manipulation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      {open ? (
        <div
          role="group"
          aria-label={accessibleName}
          className="flex flex-col gap-3 rounded-[10px] border border-line bg-surface p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">{t("timePicker.dragHint")}</span>
            <div
              role="group"
              aria-label={t("timePicker.format")}
              className="inline-flex rounded-[8px] border border-line bg-bg p-0.5"
            >
              {(["24h", "12h"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={format === mode}
                  onClick={() => selectFormat(mode)}
                  className={`rounded-[6px] px-2 py-1 font-mono text-xs transition-colors cursor-pointer touch-manipulation ${
                    format === mode ? "bg-fg text-bg font-medium" : "text-muted hover:text-fg"
                  }`}
                >
                  {mode === "24h" ? "24h" : "AM/PM"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 py-1">
            {format === "24h" ? (
              <WheelColumn
                label={t("timePicker.hour")}
                increaseLabel={t("timePicker.increaseHour")}
                decreaseLabel={t("timePicker.decreaseHour")}
                value={hour24}
                count={24}
                onChange={updateHour24}
              />
            ) : (
              <WheelColumn
                label={t("timePicker.hour")}
                increaseLabel={t("timePicker.increaseHour")}
                decreaseLabel={t("timePicker.decreaseHour")}
                value={hour12Index}
                count={12}
                displayOffset={1}
                onChange={updateHour12}
              />
            )}

            <span aria-hidden className="pt-4 font-mono text-2xl font-semibold text-muted">
              :
            </span>

            <WheelColumn
              label={t("timePicker.minute")}
              increaseLabel={t("timePicker.increaseMinute")}
              decreaseLabel={t("timePicker.decreaseMinute")}
              value={minute}
              count={60}
              onChange={updateMinute}
            />

            {format === "12h" ? (
              <div
                role="group"
                aria-label={t("timePicker.period")}
                className="ml-1 flex flex-col gap-1.5 pt-4"
              >
                {(["AM", "PM"] as const).map((period) => {
                  const active = period === "PM" ? isPm : !isPm;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPeriod(period === "PM")}
                      className={`h-11 w-12 rounded-[8px] border font-mono text-xs font-semibold transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? "border-fg bg-fg text-bg"
                          : "border-line bg-bg text-muted hover:border-faint hover:text-fg"
                      }`}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {!defaultOpen ? (
            <div className="flex items-center justify-end gap-2 border-t border-line pt-2">
              {clearable ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="h-8 rounded-[6px] px-2.5 text-xs text-muted hover:text-fg cursor-pointer"
                >
                  {t("common.clear")}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-8 rounded-[6px] bg-fg px-3 text-xs font-medium text-bg hover:opacity-90 cursor-pointer"
              >
                {t("timePicker.done")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
