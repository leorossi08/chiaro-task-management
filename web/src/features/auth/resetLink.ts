/** The token of a password link (".../#reset=abc"), or null. */
export function readResetToken(): string | null {
  return /^#reset=([\w-]+)$/.exec(window.location.hash)?.[1] ?? null;
}

/** Takes the token off the address bar, so it does not stay in the history. */
export function clearResetToken() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}
