import { apiRequest } from "../../shared/lib/api";
import { newId } from "../../shared/lib/id";
import type { Stroke } from "./strokes";

export interface Note {
  id: string;
  strokes: Stroke[];
}

/** The oldest first. Each one comes in an answer of its own, because it may be large. */
export async function listNotes(taskId: string): Promise<Note[]> {
  const heads = await apiRequest<{ id: string }[]>(`/notes?task_id=${taskId}`);
  return Promise.all(heads.map(({ id }) => apiRequest<Note>(`/notes/${id}`)));
}

/** The version tells the phones that they have to download the note again. */
export function saveNote(taskId: string, { id, strokes }: Note): Promise<void> {
  const body = { task_id: taskId, version: newId(), strokes };
  return apiRequest<void>(`/notes/${id}`, { method: "PUT", body });
}

export function deleteNote(id: string): Promise<void> {
  return apiRequest<void>(`/notes/${id}`, { method: "DELETE" });
}
