import { ApiError, apiRequest } from "../../shared/lib/api";

export interface FinishedFocus {
  id: string;
  project_id: string | null;
  seconds: number;
  ended_at: string;
}

// Per account, so a shared browser never credits one person's focus to another.
export const focusStorageKey = (userId: string) => `chiaro.focus.${userId}`;

function read(userId: string): FinishedFocus[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(focusStorageKey(userId)) ?? "[]");
    return Array.isArray(saved) ? (saved as FinishedFocus[]) : [];
  } catch {
    return [];
  }
}

function write(userId: string, items: FinishedFocus[]) {
  try {
    if (items.length > 0) window.localStorage.setItem(focusStorageKey(userId), JSON.stringify(items));
    else window.localStorage.removeItem(focusStorageKey(userId));
  } catch {
    // Storage is unavailable; there is nothing else to fall back to.
  }
}

/** The server understood the request and will never accept it. */
function isRefused(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 409 || err.status === 422);
}

/**
 * Sends the finished focus sessions still waiting, plus a new one if given. What fails stays
 * saved for the next try, and the id makes a repeated send harmless.
 * Returns whether anything was saved.
 */
export async function sendFocus(userId: string, finished?: FinishedFocus): Promise<boolean> {
  const items = read(userId);
  if (finished && !items.some((item) => item.id === finished.id)) {
    items.push(finished);
    write(userId, items);
  }
  let saved = false;
  for (const { id, ...body } of items) {
    try {
      await apiRequest<void>(`/focus-sessions/${id}`, { method: "PUT", body });
      saved = true;
    } catch (err) {
      if (!isRefused(err)) return saved;
    }
    write(
      userId,
      read(userId).filter((item) => item.id !== id),
    );
  }
  return saved;
}
