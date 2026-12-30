/** An address as typed, or null when it must not be followed. */
export function linkAddress(typed: string): string | null {
  const value = typed.trim();
  if (!value) return null;
  if (/^(https?:\/\/|mailto:)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  return `https://${value}`;
}
