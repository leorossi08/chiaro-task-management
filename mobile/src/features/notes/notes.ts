import { useSyncExternalStore } from "react";
import type { Stroke } from "./strokes";

export interface Note {
  id: string;
  strokes: Stroke[];
}

/** Prototype: notes live only while the app is open. Nothing goes to the database or the account. */
let byTask: ReadonlyMap<string, Note[]> = new Map();
const listeners = new Set<() => void>();
const NONE: Note[] = [];

function replace(next: ReadonlyMap<string, Note[]>) {
  byTask = next;
  for (const listener of listeners) listener();
}

export const notes = {
  /** Includes the ones left blank, which the task does not show. */
  of: (taskId: string) => byTask.get(taskId) ?? NONE,
  save(taskId: string, note: Note) {
    const all = notes.of(taskId);
    const known = all.some(({ id }) => id === note.id);
    const list = known ? all.map((old) => (old.id === note.id ? note : old)) : [...all, note];
    replace(new Map(byTask).set(taskId, list));
  },
  /** They belong to who signed out. */
  forget: () => replace(new Map()),
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export const written = (list: Note[]) => list.filter(({ strokes }) => strokes.length > 0);

export const useNotes = (taskId: string) =>
  useSyncExternalStore(notes.subscribe, () => notes.of(taskId));
