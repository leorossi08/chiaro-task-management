export interface EmailLink {
  /** "reset" sets a new password; "confirm" finishes signing up. */
  kind: "reset" | "confirm";
  token: string;
}

/** The link from an e-mail (".../#reset=abc" or ".../#confirm=abc"), or null. */
export function readEmailLink(): EmailLink | null {
  const [, kind, token] = /^#(reset|confirm)=([\w.-]+)$/.exec(window.location.hash) ?? [];
  return kind && token ? { kind: kind as EmailLink["kind"], token } : null;
}

/** Takes the token off the address bar, so it does not stay in the history. */
export function clearEmailLink() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
}
