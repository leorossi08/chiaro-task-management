import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import Eraser from "lucide-react-native/icons/eraser";
import PenLine from "lucide-react-native/icons/pen-line";
import Pointer from "lucide-react-native/icons/pointer";
import Redo2 from "lucide-react-native/icons/redo-2";
import Undo2 from "lucide-react-native/icons/undo-2";
import type { LucideIcon } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type PressableProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { INKS, WIDTHS } from "@/features/notes/inks";
import { notes, written } from "@/features/notes/notes";
import { Paper } from "@/features/notes/Paper";
import type { Tool } from "@/features/notes/paperPage";
import {
  addStroke,
  clearStrokes,
  eraseStrokes,
  redo,
  startHistory,
  undo,
  type History,
} from "@/features/notes/strokes";
import { Button } from "@/ui/Button";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const HINT_MS = 4000;

export default function NoteScreen() {
  const { task = "", note } = useLocalSearchParams<{ task?: string; note?: string }>();
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [id] = useState(() => note ?? randomUUID());
  const [history, setHistory] = useState(() =>
    startHistory(notes.of(task).find((saved) => saved.id === id)?.strokes ?? []),
  );
  const [number] = useState(() => {
    const shown = written(notes.of(task));
    const place = shown.findIndex((saved) => saved.id === id);
    return (place < 0 ? shown.length : place) + 1;
  });
  /** Tells the sheet to draw again what did not come from it. */
  const [revision, setRevision] = useState(0);
  const [kind, setKind] = useState<Tool["kind"]>("pen");
  const [ink, setInk] = useState(0);
  const [width, setWidth] = useState<number>(WIDTHS[1].width);
  const [options, setOptions] = useState(false);
  const [finger, setFinger] = useState(false);
  const [hint, setHint] = useState(false);

  const tool = useMemo<Tool>(
    () => (kind === "pen" ? { kind, ink, width } : { kind }),
    [kind, ink, width],
  );
  const look = useMemo(
    () => ({
      background: colors.bg,
      rule: colors.line,
      inks: INKS.map(({ color }) => colors[color]),
    }),
    [colors],
  );

  useEffect(() => notes.save(task, { id, strokes: history.strokes }), [task, id, history.strokes]);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);

  const redraw = (step: (history: History) => History) => {
    setHistory(step);
    setRevision((count) => count + 1);
    setOptions(false);
  };
  /** A second touch on the tool in use opens its options. */
  const choose = (next: Tool["kind"]) => {
    setOptions(kind === next && !options);
    setKind(next);
  };
  const allowFinger = (allowed: boolean) => {
    setFinger(allowed);
    setHint(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={{ minHeight: 64, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 4 }}>
        <ToolButton
          icon={ArrowLeft}
          aria-label={t("mobile.back")}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        />
        <Text role="heading" size={18} font="semibold" numberOfLines={1} style={{ flex: 1 }}>
          {t("mobile.notes.name", { number })}
        </Text>
        <ToolButton
          icon={Undo2}
          aria-label={t("mobile.notes.undo")}
          disabled={history.past.length === 0}
          onPress={() => redraw(undo)}
        />
        <ToolButton
          icon={Redo2}
          aria-label={t("mobile.notes.redo")}
          disabled={history.next.length === 0}
          onPress={() => redraw(redo)}
        />
      </View>
      {/* On top, because the hand rests on the lower part of the screen. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          padding: 8,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.line,
        }}
      >
        <ToolButton
          icon={PenLine}
          aria-label={t("mobile.notes.pen")}
          selected={kind === "pen"}
          onPress={() => choose("pen")}
        />
        <ToolButton
          icon={Eraser}
          aria-label={t("mobile.notes.eraser")}
          selected={kind === "eraser"}
          onPress={() => choose("eraser")}
        />
        <Divider />
        {INKS.map(({ name, color }, index) => {
          const selected = kind === "pen" && ink === index;
          return (
            <Pressable
              key={name}
              role="button"
              aria-label={t(`mobile.notes.inks.${name}`)}
              aria-selected={selected}
              onPress={() => {
                setInk(index);
                setKind("pen");
                setOptions(false);
              }}
              style={{ width: 42, height: 48, alignItems: "center", justifyContent: "center" }}
            >
              <View
                style={{
                  padding: 3,
                  borderWidth: 2,
                  borderRadius: 16,
                  borderColor: selected ? colors.fg : "transparent",
                }}
              >
                <View
                  style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors[color] }}
                />
              </View>
            </Pressable>
          );
        })}
        <Divider />
        <ToolButton
          icon={Pointer}
          aria-label={t("mobile.notes.finger")}
          selected={finger}
          onPress={() => allowFinger(!finger)}
        />
      </View>

      <View style={{ flex: 1, marginBottom: insets.bottom }}>
        <Paper
          look={look}
          tool={tool}
          finger={finger}
          strokes={history.strokes}
          revision={revision}
          onAdd={(stroke) => {
            setHistory((current) => addStroke(current, stroke));
            setHint(false);
          }}
          onErase={(ids) => setHistory((current) => eraseStrokes(current, ids))}
          onFingerRefused={() => setHint(true)}
        />
        {options ? (
          <>
            <Pressable
              aria-label={t("common.close")}
              onPress={() => setOptions(false)}
              style={{ position: "absolute", inset: 0 }}
            />
            <View
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                right: 8,
                gap: 6,
                padding: 16,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.bg,
              }}
            >
              {kind === "pen" ? (
                <>
                  <Label>{t("mobile.notes.width")}</Label>
                  <View role="radiogroup" style={{ flexDirection: "row", gap: 8 }}>
                    {WIDTHS.map((option) => {
                      const selected = option.width === width;
                      return (
                        <Pressable
                          key={option.name}
                          role="radio"
                          aria-checked={selected}
                          onPress={() => {
                            setWidth(option.width);
                            setOptions(false);
                          }}
                          style={{
                            flex: 1,
                            minHeight: 64,
                            gap: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: selected ? colors.fg : colors.line,
                            backgroundColor: selected ? colors.hover : "transparent",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 44,
                              height: option.width,
                              borderRadius: 3,
                              backgroundColor: selected ? colors.fg : colors.muted,
                            }}
                          />
                          <Text size={14} color={selected ? "fg" : "muted"}>
                            {t(`mobile.notes.widths.${option.name}`)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : (
                <Button
                  variant="danger"
                  label={t("mobile.notes.clear")}
                  onPress={() => redraw(clearStrokes)}
                />
              )}
            </View>
          </>
        ) : null}
        {hint ? (
          <View
            role="status"
            aria-live="polite"
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: 24,
              flexDirection: "row",
              alignItems: "center",
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.lineStrong,
              backgroundColor: colors.surface,
            }}
          >
            <Text size={14} style={{ flex: 1, padding: 14 }}>
              {t("mobile.notes.penOnly")}
            </Text>
            <Pressable
              role="button"
              onPress={() => allowFinger(true)}
              style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 16 }}
            >
              <Text size={14} font="semibold">
                {t("mobile.notes.useFinger")}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Divider() {
  const colors = useColors();
  return <View style={{ width: 1, height: 28, backgroundColor: colors.line }} />;
}

interface ToolButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  selected?: boolean;
}

function ToolButton({ icon: Icon, selected, disabled, ...props }: ToolButtonProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-selected={selected}
      aria-disabled={Boolean(disabled)}
      disabled={disabled}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: selected ? colors.fg : "transparent",
        backgroundColor: selected || pressed ? colors.hover : "transparent",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.35 : 1,
      })}
      {...props}
    >
      <Icon size={20} color={selected ? colors.fg : colors.muted} />
    </Pressable>
  );
}
