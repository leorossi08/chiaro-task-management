import { isScene, type Scene } from "@web/shared/theme/scene";
import { TONES, type Theme, type ToneId } from "@web/shared/theme/tones";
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

/** What each tone changes over the default of its theme. The same values as web/src/index.css. */
const TONE_COLORS: Partial<Record<ToneId, Partial<Colors>>> = {
  graphite: {
    bg: "#18181b",
    surface: "#212125",
    sunken: "#1d1d20",
    hover: "#2a2a2f",
    line: "#37373e",
    lineStrong: "#52525b",
    faint: "#82828c",
    subtle: "#9d9da6",
    muted: "#bdbdc6",
    fg: "#f4f4f5",
  },
  navy: {
    bg: "#0f172a",
    surface: "#172033",
    sunken: "#131b2e",
    hover: "#222d45",
    line: "#2b3752",
    lineStrong: "#43516f",
    faint: "#7a87a3",
    subtle: "#96a2bc",
    muted: "#bac4d8",
    fg: "#f1f5f9",
  },
  paper: {
    bg: "#f7f1e3",
    surface: "#efe8d6",
    sunken: "#e9e1cc",
    hover: "#e2d9c1",
    line: "#d8cdb2",
    lineStrong: "#bfb294",
    faint: "#7d735d",
    subtle: "#625c4c",
    muted: "#4a4538",
    fg: "#1f1c15",
  },
  mist: {
    bg: "#e9ebee",
    surface: "#f5f6f8",
    sunken: "#dfe2e6",
    hover: "#d9dce1",
    line: "#cdd1d8",
    lineStrong: "#b0b5be",
    faint: "#6b707c",
    subtle: "#545964",
    muted: "#3f434c",
    fg: "#111318",
  },
  midnight: {
    bg: "#05080f",
    surface: "#0c111c",
    sunken: "#090d16",
    hover: "#151c2b",
    line: "#222b3d",
    lineStrong: "#39455e",
    faint: "#6b768f",
    subtle: "#8a94ab",
    muted: "#b3bcd0",
    fg: "#f1f5f9",
  },
  forest: {
    bg: "#0b1410",
    surface: "#121e18",
    sunken: "#0f1914",
    hover: "#1c2c23",
    line: "#283b30",
    lineStrong: "#3e5648",
    faint: "#6f887a",
    subtle: "#8fa598",
    muted: "#b6c7bc",
    fg: "#eef5f0",
  },
  plum: {
    bg: "#160f1d",
    surface: "#1f1629",
    sunken: "#1a1223",
    hover: "#2b1f38",
    line: "#392b49",
    lineStrong: "#554169",
    faint: "#85739a",
    subtle: "#a091b3",
    muted: "#c4b8d2",
    fg: "#f5f0fa",
  },
  sky: {
    bg: "#e8f1fb",
    surface: "#f5f9fe",
    sunken: "#dde9f7",
    hover: "#d5e3f4",
    line: "#c5d6ec",
    lineStrong: "#a5bbd8",
    faint: "#647691",
    subtle: "#4f607a",
    muted: "#39475e",
    fg: "#0e1726",
  },
  rose: {
    bg: "#fbecef",
    surface: "#fef6f7",
    sunken: "#f6e0e5",
    hover: "#f2d8de",
    line: "#e8c6cf",
    lineStrong: "#d4a5b1",
    faint: "#8a656e",
    subtle: "#70505a",
    muted: "#533a42",
    fg: "#241318",
  },
  sage: {
    bg: "#e9f1e8",
    surface: "#f5f9f4",
    sunken: "#dfeade",
    hover: "#d7e4d6",
    line: "#c7d8c6",
    lineStrong: "#a6bda5",
    faint: "#647663",
    subtle: "#4f614f",
    muted: "#394739",
    fg: "#121c12",
  },
};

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

const toneKey = (theme: Theme) => `chiaro.tone.${theme}`;

const savedTone = (theme: Theme): ToneId =>
  (TONES[theme].find((tone) => tone.id === prefs.get(toneKey(theme))) ?? TONES[theme][0]).id;

const Context = createContext({
  colors: dark,
  choice: "system" as ThemeChoice,
  choose: (_choice: ThemeChoice) => {},
  fontSize: "medium" as FontSize,
  fontScale: 1,
  chooseFontSize: (_size: FontSize) => {},
  scene: "none" as Scene,
  chooseScene: (_scene: Scene) => {},
  isDark: true,
  tone: "black" as ToneId,
  chooseTone: (_theme: Theme, _tone: ToneId) => {},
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

/** The background tone in use. Picking one of the other theme switches to it. */
export const useTone = () => {
  const { isDark, tone, chooseTone } = useContext(Context);
  return { theme: (isDark ? "dark" : "light") as Theme, tone, chooseTone };
};

export function AppTheme({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState(savedTheme);
  const [fontSize, setFontSizeState] = useState(savedFontSize);
  const [scene, setScene] = useState(savedScene);
  const isDark = choice === "system" ? system !== "light" : choice === "dark";
  const [tones, setTones] = useState(() => ({
    dark: savedTone("dark"),
    light: savedTone("light"),
  }));
  const tone = isDark ? tones.dark : tones.light;
  const colors = useMemo(
    () => ({ ...(isDark ? dark : light), ...TONE_COLORS[tone] }),
    [isDark, tone],
  );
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
      isDark,
      tone,
      chooseTone: (theme: Theme, next: ToneId) => {
        prefs.set(toneKey(theme), next);
        setTones((current) => ({ ...current, [theme]: next }));
        prefs.set(KEY, theme);
        setChoice(theme);
      },
    }),
    [colors, choice, fontSize, fontScale, scene, isDark, tone],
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
