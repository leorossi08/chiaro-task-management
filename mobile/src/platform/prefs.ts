import Storage from "expo-sqlite/kv-store";

/** Choices of this phone that are not private: language, theme and the open project. */
export const prefs = {
  get: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string) => Storage.setItemSync(key, value),
  remove: (key: string) => Storage.removeItemSync(key),
};
