import { useCallback, useEffect, useState } from "react";
import type { StoredNote } from "@/data/notes";
import type { Store } from "@/data/store";
import { useAccount } from "@/features/account/AccountProvider";

/** Reads again at each change of the local copy. */
function useStored<T>(read: (store: Store) => Promise<T>, first: T): T {
  const { store } = useAccount();
  const [value, setValue] = useState(first);
  useEffect(() => {
    let current = true;
    const load = () => {
      const { revision } = store;
      read(store)
        .then((found) => {
          if (current && revision === store.revision) setValue(found);
        })
        // The account may be closed during a reading.
        .catch(() => undefined);
    };
    load();
    const stop = store.subscribe(load);
    return () => {
      current = false;
      stop();
    };
  }, [store, read]);
  return value;
}

const NONE: StoredNote[] = [];
const SENT = { count: 0, error: null as string | null };
const readUnsent = (store: Store) => store.notes.unsent();

/** The notes of a task, the oldest first. */
export function useNotes(taskId: string): StoredNote[] {
  const read = useCallback((store: Store) => store.notes.of(taskId), [taskId]);
  return useStored(read, NONE);
}

export const useUnsentNotes = () => useStored(readUnsent, SENT);
