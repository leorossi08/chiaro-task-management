import { useRouter } from "expo-router";
import Plus from "lucide-react-native/icons/plus";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { errorMessage } from "@/i18n";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { INKS } from "@web/features/notes/inks";
import { SHEET_WIDTH, strokePath, type Stroke } from "@web/features/notes/strokes";
import { useNotes, useUnsentNotes } from "./useNotes";

const HEIGHT = 136;

/** The handwritten notes of a task, small, and the way to a new one. */
export function NotesField({ taskId }: { taskId: string }) {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const list = useNotes(taskId);
  const { error } = useUnsentNotes();
  const open = (note?: string) =>
    router.push({ pathname: "/note", params: { task: taskId, ...(note ? { note } : {}) } });
  const card = {
    flexBasis: "30%",
    flexGrow: 1,
    maxWidth: "32%",
    height: HEIGHT,
    borderRadius: 8,
    borderWidth: 1,
    overflow: "hidden",
  } as const;
  return (
    <View style={{ gap: 6 }}>
      <Label>{t("notes.title")}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {list.map((note, index) => (
          <Pressable
            key={note.id}
            role="button"
            aria-label={t("notes.open", { number: index + 1 })}
            disabled={!note.strokes}
            onPress={() => open(note.id)}
            style={{ ...card, borderColor: colors.line, backgroundColor: colors.surface }}
          >
            {note.strokes ? (
              <Thumbnail strokes={note.strokes} />
            ) : (
              <Text size={12.5} color="muted" style={{ padding: 10 }}>
                {t("mobile.notes.downloading")}
              </Text>
            )}
          </Pressable>
        ))}
        <Pressable
          role="button"
          onPress={() => open()}
          style={{
            ...card,
            borderStyle: "dashed",
            borderColor: colors.lineStrong,
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: 8,
          }}
        >
          <Plus size={20} color={colors.muted} />
          <Text size={14} color="muted" style={{ textAlign: "center" }}>
            {t("notes.add")}
          </Text>
        </Pressable>
      </View>
      {error && list.length > 0 ? (
        <Text size={12.5} color="muted">
          {t("mobile.notes.onlyHere")} {errorMessage(error)}
        </Text>
      ) : null}
    </View>
  );
}

function Thumbnail({ strokes }: { strokes: Stroke[] }) {
  const colors = useColors();
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${SHEET_WIDTH} ${SHEET_WIDTH * 1.2}`}
      preserveAspectRatio="xMidYMin meet"
      pointerEvents="none"
    >
      {strokes.map((stroke) => (
        <Path
          key={stroke.id}
          d={strokePath(stroke)}
          fill="none"
          stroke={colors[INKS[stroke.ink]?.color ?? "fg"]}
          strokeWidth={Math.max(4, stroke.width * 1.4)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
