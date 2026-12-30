import { FORMATS, type Format } from "@web/shared/lib/formatMarkdown";
import type { LucideIcon } from "lucide-react-native";
import Bold from "lucide-react-native/icons/bold";
import Heading from "lucide-react-native/icons/heading";
import Italic from "lucide-react-native/icons/italic";
import Link from "lucide-react-native/icons/link";
import List from "lucide-react-native/icons/list";
import ListChecks from "lucide-react-native/icons/list-checks";
import ListOrdered from "lucide-react-native/icons/list-ordered";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useColors } from "@/ui/theme";

/** The limit of the API. */
export const MAX_LENGTH = 10000;

const ICONS: Record<Format, LucideIcon> = {
  heading: Heading,
  bold: Bold,
  italic: Italic,
  bullets: List,
  numbers: ListOrdered,
  checklist: ListChecks,
  link: Link,
};

interface FormatToolbarProps {
  onFormat: (format: Format) => void;
  /** What the text under the cursor already has. */
  active?: string[];
}

export function FormatToolbar({ onFormat, active = [] }: FormatToolbarProps) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View role="group" aria-label={t("markdownEditor.toolbar")} style={{ flexDirection: "row" }}>
      {FORMATS.map((kind) => {
        const Icon = ICONS[kind];
        const on = active.includes(kind);
        return (
          <Pressable
            key={kind}
            role="button"
            aria-label={t(`markdownEditor.formats.${kind}`)}
            aria-pressed={on}
            accessibilityState={{ selected: on }}
            onPress={() => onFormat(kind)}
            style={({ pressed }) => ({
              flex: 1,
              height: 44,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: on ? colors.fg : pressed ? colors.hover : "transparent",
            })}
          >
            <Icon size={18} color={on ? colors.bg : colors.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}
