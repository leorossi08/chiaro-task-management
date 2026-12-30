import type { NoteStore } from "../data/notes";
import type { NoteHead } from "../data/types";
import type { Stroke } from "@web/features/notes/strokes";
import { ApiError, type Send } from "./api";

/** The API that is running does not know the notes yet. They wait on the phone. */
export const NOTES_UNAVAILABLE = "notes_unavailable";

/**
 * Runs after the tasks, so that a large note on a slow network never holds them back. Whatever
 * the API refuses stays on the phone and is tried again in the next sync.
 */
export async function syncNotes(notes: NoteStore, send: Send, stopped: () => boolean) {
  for (const id of await notes.waiting()) {
    const note = stopped() ? null : await notes.toSend(id);
    if (!note) continue;
    const { task_id, version, strokes } = note;
    try {
      await send(
        strokes.length > 0
          ? { method: "PUT", path: `/notes/${id}`, body: { task_id, version, strokes } }
          : { method: "DELETE", path: `/notes/${id}` },
      );
      await notes.sent(note);
    } catch (err) {
      const unavailable = err instanceof ApiError && err.status === 404 && !err.isRefusal;
      if (!unavailable && !(err instanceof ApiError && err.isRefusal)) throw err;
      await notes.refused(note, unavailable ? NOTES_UNAVAILABLE : err.code);
    }
  }
  for (const id of await notes.missing()) {
    if (stopped()) return;
    try {
      const { data } = await send<NoteHead & { strokes: Stroke[] }>({ path: `/notes/${id}` });
      await notes.received(data);
    } catch (err) {
      // Deleted a moment ago: the next list will not have it.
      if (!(err instanceof ApiError && err.status === 404)) throw err;
    }
  }
}
