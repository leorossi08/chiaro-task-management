export type Theme = "light" | "dark";

/** Background tones of each theme. The first one is the default. Shared with the app. */
export const TONES = {
  dark: [
    { id: "black", bg: "#000000", fg: "#fafafa" },
    { id: "graphite", bg: "#18181b", fg: "#f4f4f5" },
    { id: "navy", bg: "#0f172a", fg: "#f1f5f9" },
    { id: "midnight", bg: "#05080f", fg: "#f1f5f9" },
    { id: "forest", bg: "#0b1410", fg: "#eef5f0" },
    { id: "plum", bg: "#160f1d", fg: "#f5f0fa" },
  ],
  light: [
    { id: "white", bg: "#ffffff", fg: "#0a0a0a" },
    { id: "paper", bg: "#f7f1e3", fg: "#1f1c15" },
    { id: "mist", bg: "#e9ebee", fg: "#111318" },
    { id: "sky", bg: "#e8f1fb", fg: "#0e1726" },
    { id: "rose", bg: "#fbecef", fg: "#241318" },
    { id: "sage", bg: "#e9f1e8", fg: "#121c12" },
  ],
} as const;

export type ToneId = (typeof TONES)[Theme][number]["id"];
