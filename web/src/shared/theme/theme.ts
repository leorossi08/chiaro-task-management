import { useSyncExternalStore } from "react";
import { isScene, type Scene } from "./scene";

export type Theme = "light" | "dark";

/** Background tones of each theme. The first one is the default, styled in index.css. */
export const TONES = {
  dark: [
    { id: "black", bg: "#000000", fg: "#fafafa" },
    { id: "graphite", bg: "#18181b", fg: "#f4f4f5" },
    { id: "navy", bg: "#0f172a", fg: "#f1f5f9" },
  ],
  light: [
    { id: "white", bg: "#ffffff", fg: "#0a0a0a" },
    { id: "paper", bg: "#f7f1e3", fg: "#1f1c15" },
    { id: "mist", bg: "#e9ebee", fg: "#111318" },
  ],
} as const;

export type ToneId = (typeof TONES)[Theme][number]["id"];

export const FONT_SIZES = ["small", "medium", "large"] as const;
export type FontSize = (typeof FONT_SIZES)[number];

const listeners = new Set<() => void>();

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function currentTone(): ToneId {
  const tones = TONES[currentTheme()];
  const saved = document.documentElement.dataset.tone;
  return (tones.find((tone) => tone.id === saved) ?? tones[0]).id;
}

function currentFontSize(): FontSize {
  const saved = document.documentElement.dataset.fontSize;
  return saved === "small" || saved === "large" ? saved : "medium";
}

function currentScene(): Scene {
  const saved = document.documentElement.dataset.scene;
  return isScene(saved) ? saved : "none";
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The look still changes, it just will not survive a reload.
  }
}

/** The board does this in index.html, before the first paint. The other pages call this. */
export function applySavedTheme() {
  const saved = read("chiaro.theme");
  const system = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  const theme = saved === "light" || saved === "dark" ? saved : system;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.tone = read(`chiaro.tone.${theme}`) ?? "";
  const fontSize = read("chiaro.fontSize");
  if (fontSize === "small" || fontSize === "medium" || fontSize === "large") {
    document.documentElement.dataset.fontSize = fontSize;
  }
  const scene = read("chiaro.scene");
  if (isScene(scene)) document.documentElement.dataset.scene = scene;
  syncThemeColor();
}

/** Keeps the browser bar in the same colour as the page. */
export function syncThemeColor() {
  const tone = TONES[currentTheme()].find((item) => item.id === currentTone());
  if (tone) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tone.bg);
}

/** Switches theme. Each theme remembers its own tone. */
export function setTheme(theme: Theme, tone?: ToneId) {
  const next = tone ?? read(`chiaro.tone.${theme}`) ?? TONES[theme][0].id;
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.tone = next;
  save("chiaro.theme", theme);
  save(`chiaro.tone.${theme}`, next);
  syncThemeColor();
  listeners.forEach((listener) => listener());
}

/** Scales the interface text size across the app. */
export function setFontSize(size: FontSize) {
  document.documentElement.dataset.fontSize = size;
  save("chiaro.fontSize", size);
  listeners.forEach((listener) => listener());
}

/** Picks the animation behind the page. It goes with any theme and tone. */
export function setScene(scene: Scene) {
  document.documentElement.dataset.scene = scene;
  save("chiaro.scene", scene);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): { theme: Theme; tone: ToneId } {
  const theme = useSyncExternalStore(subscribe, currentTheme);
  const tone = useSyncExternalStore(subscribe, currentTone);
  return { theme, tone };
}

export function useScene(): Scene {
  return useSyncExternalStore(subscribe, currentScene);
}

export function useFontSize(): FontSize {
  return useSyncExternalStore(subscribe, currentFontSize);
}
