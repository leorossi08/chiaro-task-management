import { useSyncExternalStore } from "react";
import { getActiveLanguage } from "../i18n";

export const TIME_FORMATS = ["24h", "12h"] as const;
export type TimeFormat = (typeof TIME_FORMATS)[number];

const FORMAT_KEY = "chiaro.timeFormat";
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTimeFormat(): TimeFormat {
  try {
    const saved = window.localStorage.getItem(FORMAT_KEY);
    if (saved === "24h" || saved === "12h") return saved;
  } catch {
    // Fall back to locale default when storage is unavailable.
  }
  return getActiveLanguage() === "en-US" ? "12h" : "24h";
}

export function setTimeFormat(format: TimeFormat) {
  try {
    window.localStorage.setItem(FORMAT_KEY, format);
  } catch {
    // Still update listeners in memory.
  }
  notify();
}

export function useTimeFormat(): TimeFormat {
  return useSyncExternalStore(subscribe, getTimeFormat, () => "24h");
}
