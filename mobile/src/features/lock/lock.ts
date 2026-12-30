import { prefs } from "@/platform/prefs";

const KEY = "chiaro.lock";
const listeners = new Set<() => void>();

/** Whether the app asks for the fingerprint. Outside the app, titles are hidden too. */
export const lock = {
  enabled: () => prefs.get(KEY) === "on",
  set(enabled: boolean) {
    prefs.set(KEY, enabled ? "on" : "off");
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
