import { focusStorageKey } from "../pomodoro/focusQueue";
import { POMODORO_STORAGE_KEY } from "../pomodoro/usePomodoro";
import { PROJECT_STORAGE_KEY } from "../projects/useProjects";

/** Theme, language and menu state stay: they belong to the browser, not to the account. */
export function forgetAccount(userId: string) {
  try {
    for (const key of [POMODORO_STORAGE_KEY, PROJECT_STORAGE_KEY, focusStorageKey(userId)]) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Storage is unavailable, so nothing was saved either.
  }
}
