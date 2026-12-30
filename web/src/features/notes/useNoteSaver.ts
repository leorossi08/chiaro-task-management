import { useCallback, useEffect, useRef, useState } from "react";
import { deleteNote, saveNote, type Note } from "./api";
import type { Stroke } from "./strokes";

/** Unlike the app, the site keeps no copy: what was not sent is lost with the page. */
const SAVE_AFTER_MS = 1500;

/** Saves after each pause, one request at a time, always with the latest strokes. */
export function useNoteSaver(taskId: string, note: Note) {
  const { id } = note;
  const latest = useRef(note.strokes);
  const stored = useRef(note.strokes);
  /** Whether the account may have the note. Also after a request whose answer was lost. */
  const known = useRef(note.strokes.length > 0);
  const running = useRef<Promise<boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const run = useCallback(async () => {
    if (latest.current === stored.current) return true;
    setSaving(true);
    try {
      while (latest.current !== stored.current) {
        const strokes: Stroke[] = latest.current;
        if (strokes.length > 0) {
          known.current = true;
          await saveNote(taskId, { id, strokes });
        } else if (known.current) {
          await deleteNote(id);
          known.current = false;
        }
        stored.current = strokes;
      }
      setError(null);
      return true;
    } catch (err) {
      setError(err);
      return false;
    } finally {
      setSaving(false);
    }
  }, [taskId, id]);

  /** Answers whether everything is saved. */
  const flush = useCallback((): Promise<boolean> => {
    running.current ??= run().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [run]);

  const change = useCallback((strokes: Stroke[]) => {
    latest.current = strokes;
  }, []);

  useEffect(() => {
    const save = () => void flush();
    const warn = (event: BeforeUnloadEvent) => {
      if (latest.current === stored.current) return;
      save();
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", save);
    window.addEventListener("online", save);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", save);
      window.removeEventListener("online", save);
      window.removeEventListener("beforeunload", warn);
    };
  }, [flush]);

  return { change, flush, stored, saving, error, delay: SAVE_AFTER_MS };
}
