import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { prefs } from "@/platform/prefs";

/** The same values as web/src/index.css. */
const dark = {
  bg: "#000000",
  surface: "#0a0a0a",
  sunken: "#050505",
  hover: "#141414",
  line: "#262626",
  lineStrong: "#3f3f46",
  faint: "#52525b",
  subtle: "#71717a",
  muted: "#a1a1aa",
  fg: "#fafafa",
  danger: "#f87171",
  dangerLine: "#7f1d1d",
  dangerBg: "#1f0a0a",
  todo: "#a855f7",
  doing: "#3b82f6",
  done: "#22c55e",
  logo1: "#3f3f46",
  logo2: "#a1a1aa",
};

export type Colors = typeof dark;

const light: Colors = {
  bg: "#ffffff",
  surface: "#f6f6f7",
  sunken: "#efeff1",
  hover: "#e9e9ec",
  line: "#e4e4e7",
  lineStrong: "#c4c4cb",
  faint: "#8e8e98",
  subtle: "#6b6b74",
  muted: "#52525b",
  fg: "#0a0a0a",
  danger: "#b91c1c",
  dangerLine: "#fca5a5",
  dangerBg: "#fef2f2",
  todo: "#9333ea",
  doing: "#2563eb",
  done: "#16a34a",
  logo1: "#d4d4d8",
  logo2: "#71717a",
};

export const PALETTES = { dark, light };

export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

const KEY = "chiaro.theme";

/** For the widget, which is drawn outside of React's tree. */
export const savedTheme = (): ThemeChoice =>
  THEME_CHOICES.find((value) => value === prefs.get(KEY)) ?? "system";

const Context = createContext({
  colors: dark,
  choice: "system" as ThemeChoice,
  choose: (_choice: ThemeChoice) => {},
});

export const useThemeChoice = () => useContext(Context);
export const useColors = () => useContext(Context).colors;

export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState(savedTheme);
  const isDark = choice === "system" ? system !== "light" : choice === "dark";
  const colors = isDark ? dark : light;

  useEffect(() => {
    // What shows behind the screens, as during a rotation or a transition.
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors]);

  const value = useMemo(
    () => ({
      colors,
      choice,
      choose: (next: ThemeChoice) => {
        prefs.set(KEY, next);
        setChoice(next);
      },
    }),
    [colors, choice],
  );
  const navigation = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.bg, card: colors.bg } };
  }, [isDark, colors]);

  return (
    <Context.Provider value={value}>
      <ThemeProvider value={navigation}>
        <StatusBar style={isDark ? "light" : "dark"} />
        {children}
      </ThemeProvider>
    </Context.Provider>
  );
}
