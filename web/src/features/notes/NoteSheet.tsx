import { ArrowLeft, Eraser, PenLine, Pointer, Redo2, Undo2, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import type { Note } from "./api";
import { INKS, WIDTHS } from "./inks";
import { Paper } from "./Paper";
import type { PaperLook, Tool } from "./paperPage";
import {
  addStroke,
  clearStrokes,
  eraseStrokes,
  fitWidth,
  redo,
  startHistory,
  undo,
  type History,
} from "./strokes";
import { useNoteSaver } from "./useNoteSaver";

const HINT_MS = 4000;

/** Most phones have no pen, so the choice is kept while the page is open. */
let fingerWrites = false;

function currentLook(): PaperLook {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => style.getPropertyValue(`--color-${name}`).trim();
  return {
    background: color("bg"),
    rule: color("line"),
    inks: INKS.map((ink) => color(ink.color)),
  };
}

interface NoteSheetProps {
  taskId: string;
  note: Note;
  number: number;
  /** With what the account has now. */
  onClose: (note: Note) => void;
}

/**
 * Covers the screen, to write by hand. The same tools as in the app. Who opens it adds an entry
 * to the browser history.
 */
export function NoteSheet({ taskId, note, number, onClose }: NoteSheetProps) {
  const { t } = useTranslation();
  const [history, setHistory] = useState(() => startHistory(note.strokes));
  /** Tells the sheet to draw again what did not come from it. */
  const [revision, setRevision] = useState(0);
  const [kind, setKind] = useState<Tool["kind"]>("pen");
  const [ink, setInk] = useState(0);
  const [width, setWidth] = useState<number>(WIDTHS[1].width);
  const [options, setOptions] = useState(false);
  const [finger, setFinger] = useState(fingerWrites);
  const [hint, setHint] = useState(false);
  const [look] = useState(currentLook);
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { change, flush, stored, saving, error, delay } = useNoteSaver(taskId, note);
  const { strokes } = history;

  const tool = useMemo<Tool>(
    () => (kind === "pen" ? { kind, ink, width } : { kind }),
    [kind, ink, width],
  );
  // Only what did not come from the sheet can be out of it.
  const sheetWidth = useMemo(() => fitWidth(strokes, size.width, size.height), [size, revision]);

  useEffect(() => {
    change(strokes);
    const timer = setTimeout(() => void flush(), delay);
    return () => clearTimeout(timer);
  }, [strokes, change, flush, delay]);

  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    const element = area.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const leaving = useRef(false);
  /** Every way out goes through the browser history, where the phone's back button goes too. */
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    window.history.back();
  }, []);

  async function close() {
    leaving.current = true;
    if ((await flush()) || window.confirm(t("notes.discard"))) {
      onClose({ id: note.id, strokes: stored.current });
      return;
    }
    window.history.pushState(null, "");
    leaving.current = false;
  }

  const latestClose = useRef(close);
  useEffect(() => {
    latestClose.current = close;
  });
  useEffect(() => {
    const handleBack = () => void latestClose.current();
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, []);
  useEffect(() => {
    // Before the task below, which would close too.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      leave();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [leave]);

  const redraw = (step: (history: History) => History) => {
    setHistory(step);
    setRevision((count) => count + 1);
    setOptions(false);
  };
  /** A second touch on the tool in use opens its options. */
  const choose = (next: Tool["kind"]) => {
    setOptions(kind === next && !options);
    setKind(next);
  };
  const allowFinger = (allowed: boolean) => {
    fingerWrites = allowed;
    setFinger(allowed);
    setHint(false);
  };

  const name = t("notes.name", { number });
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      className="fixed inset-0 z-[60] flex touch-manipulation flex-col items-center bg-bg text-fg select-none"
    >
      <div className="flex w-full max-w-lg shrink-0 items-center gap-1 px-1 py-1.5">
        <ToolButton icon={ArrowLeft} label={t("notes.back")} onClick={leave} />
        <h2 className="flex-1 truncate text-lg font-semibold">{name}</h2>
        <span role="status" className="px-1 text-xs text-muted">
          {saving ? t("notes.saving") : null}
          {!saving && !error && strokes !== note.strokes && strokes === stored.current
            ? t("notes.saved")
            : null}
        </span>
        <ToolButton
          icon={Undo2}
          label={t("notes.undo")}
          disabled={history.past.length === 0}
          onClick={() => redraw(undo)}
        />
        <ToolButton
          icon={Redo2}
          label={t("notes.redo")}
          disabled={history.next.length === 0}
          onClick={() => redraw(redo)}
        />
      </div>
      {/* On top, because the hand rests on the lower part of the screen. */}
      <div className="flex w-full shrink-0 justify-center border-y border-line">
        <div className="flex w-full max-w-lg items-center justify-between p-2">
          <ToolButton
            icon={PenLine}
            label={t("notes.pen")}
            pressed={kind === "pen"}
            onClick={() => choose("pen")}
          />
          <ToolButton
            icon={Eraser}
            label={t("notes.eraser")}
            pressed={kind === "eraser"}
            onClick={() => choose("eraser")}
          />
          <span className="h-7 w-px bg-line" />
          {INKS.map((option, index) => {
            const selected = kind === "pen" && ink === index;
            return (
              <button
                key={option.name}
                type="button"
                aria-label={t(`notes.inks.${option.name}`)}
                aria-pressed={selected}
                onClick={() => {
                  setInk(index);
                  setKind("pen");
                  setOptions(false);
                }}
                className="inline-flex h-11 w-9 items-center justify-center cursor-pointer"
              >
                <span
                  className={`rounded-full border-2 p-[3px] ${selected ? "border-fg" : "border-transparent"}`}
                >
                  <span
                    className="block h-[22px] w-[22px] rounded-full"
                    style={{ backgroundColor: look.inks[index] }}
                  />
                </span>
              </button>
            );
          })}
          <span className="h-7 w-px bg-line" />
          <ToolButton
            icon={Pointer}
            label={t("notes.finger")}
            pressed={finger}
            onClick={() => allowFinger(!finger)}
          />
        </div>
      </div>
      {error ? (
        <p role="alert" className="flex w-full max-w-lg items-center gap-3 px-4 py-1 text-sm text-danger">
          <span className="flex-1">
            {t("notes.notSaved")} {translateApiError(error, t)}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => void flush()}
            className="min-h-11 underline cursor-pointer"
          >
            {t("common.retry")}
          </button>
        </p>
      ) : null}

      <div ref={area} className="relative min-h-0 w-full max-w-lg flex-1">
        <div className="mx-auto h-full" style={{ width: sheetWidth || "100%" }}>
          <Paper
            label={name}
            look={look}
            tool={tool}
            finger={finger}
            strokes={strokes}
            revision={revision}
            onAdd={(stroke) => {
              setHistory((current) => addStroke(current, stroke));
              setHint(false);
            }}
            onErase={(ids) => setHistory((current) => eraseStrokes(current, ids))}
            onFingerRefused={() => setHint(true)}
          />
        </div>
        {options ? (
          <>
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={() => setOptions(false)}
              className="absolute inset-0"
            />
            <div className="absolute inset-x-2 top-2 flex flex-col gap-2 rounded-[14px] border border-line bg-bg p-4">
              {kind === "pen" ? (
                <>
                  <span className="font-mono text-xs uppercase tracking-wider text-muted">
                    {t("notes.width")}
                  </span>
                  <div role="radiogroup" aria-label={t("notes.width")} className="flex gap-2">
                    {WIDTHS.map((option) => {
                      const selected = option.width === width;
                      return (
                        <button
                          key={option.name}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            setWidth(option.width);
                            setOptions(false);
                          }}
                          className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-2 rounded-[8px] border text-sm cursor-pointer ${
                            selected ? "border-fg bg-hover text-fg" : "border-line text-muted"
                          }`}
                        >
                          <span
                            className="w-11 rounded-full bg-current"
                            style={{ height: option.width }}
                          />
                          {t(`notes.widths.${option.name}`)}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <Button variant="danger" onClick={() => redraw(clearStrokes)}>
                  {t("notes.clear")}
                </Button>
              )}
            </div>
          </>
        ) : null}
        {hint ? (
          <div
            role="status"
            className="absolute inset-x-4 bottom-6 flex items-center rounded-[8px] border border-line-strong bg-surface text-sm"
          >
            <span className="flex-1 p-3.5">{t("notes.penOnly")}</span>
            <button
              type="button"
              onClick={() => allowFinger(true)}
              className="min-h-12 px-4 font-semibold cursor-pointer"
            >
              {t("notes.useFinger")}
            </button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

interface ToolButtonProps {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolButton({ icon: Icon, label, pressed, disabled, onClick }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border cursor-pointer hover:bg-hover disabled:cursor-default disabled:opacity-35 ${
        pressed ? "border-fg bg-hover text-fg" : "border-transparent text-muted"
      }`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
