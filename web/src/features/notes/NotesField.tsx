import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { newId } from "../../shared/lib/id";
import { listNotes, type Note } from "./api";
import { INKS } from "./inks";
import { NoteSheet } from "./NoteSheet";
import { SHEET_WIDTH, strokePath, type Stroke } from "./strokes";

/**
 * The handwritten notes of a task. New ones start on a phone; on a computer the field appears
 * only when there is something to see.
 */
export function NotesField({ taskId }: { taskId: string }) {
  const { t } = useTranslation();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [open, setOpen] = useState<Note | null>(null);

  const load = useCallback(() => {
    let current = true;
    setError(null);
    listNotes(taskId).then(
      (found) => current && setNotes(found),
      (err: unknown) => current && setError(err),
    );
    return () => {
      current = false;
    };
  }, [taskId]);
  useEffect(load, [load]);

  function show(note: Note) {
    // The phone's back button then closes the sheet, and not the site.
    window.history.pushState(null, "");
    setOpen(note);
  }

  function close({ id, strokes }: Note) {
    setOpen(null);
    setNotes((before) => {
      const list = before ?? [];
      if (strokes.length === 0) return list.filter((note) => note.id !== id);
      if (!list.some((note) => note.id === id)) return [...list, { id, strokes }];
      return list.map((note) => (note.id === id ? { id, strokes } : note));
    });
  }

  const card = "h-34 overflow-hidden rounded-[8px] border cursor-pointer touch-manipulation";
  const number = open ? (notes ?? []).findIndex(({ id }) => id === open.id) : -1;
  return (
    <div className={`flex flex-col gap-1.5 ${notes?.length || error ? "" : "sm:pointer-fine:hidden"}`}>
      <span className="font-mono text-xs uppercase tracking-wider text-muted">
        {t("notes.title")}
      </span>
      {error ? (
        <p className="text-xs text-danger">
          {translateApiError(error, t)}{" "}
          <button type="button" onClick={load} className="min-h-9 underline cursor-pointer">
            {t("common.retry")}
          </button>
        </p>
      ) : notes ? (
        <div className="grid grid-cols-3 gap-2">
          {notes.map((note, index) => (
            <button
              key={note.id}
              type="button"
              aria-label={t("notes.open", { number: index + 1 })}
              onClick={() => show(note)}
              className={`${card} border-line bg-bg hover:border-line-strong`}
            >
              <Thumbnail strokes={note.strokes} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => show({ id: newId(), strokes: [] })}
            className={`${card} flex flex-col items-center justify-center gap-2 border-dashed border-line-strong p-2 text-sm text-muted hover:text-fg sm:pointer-fine:hidden`}
          >
            <Plus className="h-5 w-5" />
            {t("notes.add")}
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">{t("notes.loading")}</p>
      )}
      {open ? (
        <NoteSheet
          taskId={taskId}
          note={open}
          number={(number < 0 ? (notes?.length ?? 0) : number) + 1}
          onClose={close}
        />
      ) : null}
    </div>
  );
}

function Thumbnail({ strokes }: { strokes: Stroke[] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${SHEET_WIDTH} ${SHEET_WIDTH * 1.2}`}
      preserveAspectRatio="xMidYMin meet"
      className="pointer-events-none h-full w-full"
    >
      {strokes.map((stroke) => (
        <path
          key={stroke.id}
          d={strokePath(stroke)}
          fill="none"
          stroke={`var(--color-${INKS[stroke.ink]?.color ?? "fg"})`}
          strokeWidth={Math.max(4, stroke.width * 1.4)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
