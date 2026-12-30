import { isScene, type Scene } from "@web/shared/theme/scene";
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

export const FONT_SIZES = ["small", "medium", "large"] as const;
export type FontSize = (typeof FONT_SIZES)[number];

export const FONT_SCALES: Record<FontSize, number> = {
  small: 0.875,
  medium: 1,
  large: 1.125,
};

const KEY = "chiaro.theme";
const FONT_SIZE_KEY = "chiaro.fontSize";
const SCENE_KEY = "chiaro.scene";

/** For the widget, which is drawn outside of React's tree. */
export const savedTheme = (): ThemeChoice =>
  THEME_CHOICES.find((value) => value === prefs.get(KEY)) ?? "system";

export const savedFontSize = (): FontSize =>
  FONT_SIZES.find((value) => value === prefs.get(FONT_SIZE_KEY)) ?? "medium";

const savedScene = (): Scene => {
  const value = prefs.get(SCENE_KEY);
  return isScene(value) ? value : "none";
};

const Context = createContext({
  colors: dark,
  choice: "system" as ThemeChoice,
  choose: (_choice: ThemeChoice) => {},
  fontSize: "medium" as FontSize,
  fontScale: 1,
  chooseFontSize: (_size: FontSize) => {},
  scene: "none" as Scene,
  chooseScene: (_scene: Scene) => {},
});

export const useThemeChoice = () => useContext(Context);
export const useColors = () => useContext(Context).colors;
export const useFontSize = () => {
  const { fontSize, fontScale, chooseFontSize } = useContext(Context);
  return { fontSize, fontScale, chooseFontSize };
};

/** The animation behind the screens. */
export const useScene = () => {
  const { scene, chooseScene } = useContext(Context);
  return { scene, chooseScene };
};

export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState(savedTheme);
  const [fontSize, setFontSizeState] = useState(savedFontSize);
  const [scene, setScene] = useState(savedScene);
  const isDark = choice === "system" ? system !== "light" : choice === "dark";
  const colors = isDark ? dark : light;
  const fontScale = FONT_SCALES[fontSize];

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
      fontSize,
      fontScale,
      chooseFontSize: (next: FontSize) => {
        prefs.set(FONT_SIZE_KEY, next);
        setFontSizeState(next);
      },
      scene,
      chooseScene: (next: Scene) => {
        prefs.set(SCENE_KEY, next);
        setScene(next);
      },
    }),
    [colors, choice, fontSize, fontScale, scene],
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
