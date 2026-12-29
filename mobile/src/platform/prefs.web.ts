export const prefs = {
  get: (key: string): string | null => localStorage.getItem(key),
  set: (key: string, value: string) => localStorage.setItem(key, value),
};
