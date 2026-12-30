import { useCallback, useRef } from "react";

/**
 * Keeps the list from being read halfway through a change. Without this, a search made right
 * after dragging a task could bring it back to the column it had just left.
 */
export function useWrites() {
  const pending = useRef(new Set<Promise<unknown>>());
  const started = useRef(0);

  const write = useCallback(async <T>(request: () => Promise<T>): Promise<T> => {
    started.current++;
    const saving = request();
    pending.current.add(saving);
    try {
      return await saving;
    } finally {
      pending.current.delete(saving);
    }
  }, []);

  /** Waits for what is being saved, and reads again if another change began meanwhile. */
  const readSettled = useCallback(async <T>(read: () => Promise<T>): Promise<T> => {
    for (;;) {
      while (pending.current.size > 0) await Promise.allSettled(pending.current);
      const before = started.current;
      const result = await read();
      if (before === started.current) return result;
    }
  }, []);

  return { write, readSettled };
}
