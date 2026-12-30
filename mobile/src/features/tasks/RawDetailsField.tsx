import {
  applyEdit,
  formatMarkdown,
  type Format,
  type Selection,
} from "@web/shared/lib/formatMarkdown";
import { useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View, type TextInput } from "react-native";
import { Field } from "@/ui/Field";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { FormatToolbar, MAX_LENGTH } from "./FormatToolbar";
import { Markdown } from "./Markdown";

interface DetailsFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Opens on the formatted text, for a task that already has details. */
  formatted: boolean;
}

/**
 * Only used when the visual editor cannot keep everything that is in a text. between the
 * raw text, with buttons to format, and how it looks.
 */
export function RawDetailsField({ value, onChange, formatted }: DetailsFieldProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const [preview, setPreview] = useState(formatted);
  /** Whoever goes back to the raw text wants to write, but the screen must not open typing. */
  const [switched, setSwitched] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  /** Where the cursor is. Before the first touch, the end of the text. */
  const cursor = useRef<Selection | null>(null);
  /** Only set right after a button, to place the cursor. Typing needs it free. */
  const [placed, setPlaced] = useState<Selection>();

  function format(kind: Format) {
    const selection = cursor.current ?? { start: value.length, end: value.length };
    const edit = formatMarkdown(value, selection, kind, t("markdownEditor.sample"));
    const next = applyEdit(value, edit);
    if (next.length > MAX_LENGTH) return;
    onChange(next);
    cursor.current = edit.selection;
    setPlaced(edit.selection);
    input.current?.focus();
  }

  const header = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Label>{t("tasks.form.descriptionLabel")}</Label>
      <View
        role="group"
        aria-label={t("markdownEditor.mode")}
        style={{
          flexDirection: "row",
          gap: 4,
          padding: 2,
          borderWidth: 1,
          borderRadius: 8,
          borderColor: colors.line,
        }}
      >
        {[false, true].map((mode) => (
          <Pressable
            key={String(mode)}
            role="button"
            aria-pressed={preview === mode}
            accessibilityState={{ selected: preview === mode }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              setPreview(mode);
              setSwitched(true);
              cursor.current = null;
              setPlaced(undefined);
            }}
            style={{
              minHeight: 36,
              justifyContent: "center",
              paddingHorizontal: 12,
              borderRadius: 6,
              backgroundColor: preview === mode ? colors.fg : "transparent",
            }}
          >
            <Text size={12} font="mono" color={preview === mode ? "bg" : "muted"}>
              {t(mode ? "markdownEditor.preview" : "markdownEditor.raw")}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  if (!preview) {
    return (
      <View style={{ gap: 6 }}>
        <Field
          label={t("tasks.form.descriptionLabel")}
          header={
            <>
              {header}
              <FormatToolbar onFormat={format} />
            </>
          }
          ref={input}
          placeholder={t("tasks.form.descriptionPlaceholder")}
          value={value}
          onChangeText={(text) => {
            setPlaced(undefined);
            onChange(text);
          }}
          selection={placed}
          onSelectionChange={({ nativeEvent }) => {
            cursor.current = nativeEvent.selection;
            setPlaced(undefined);
          }}
          maxLength={MAX_LENGTH}
          multiline
          autoFocus={switched}
        />
        <Text size={12} color="subtle">
          {t("markdownEditor.hint")}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: 6 }}>
      {header}
      <View
        style={{
          minHeight: 120,
          padding: 14,
          borderWidth: 1,
          borderRadius: 8,
          borderColor: colors.line,
          backgroundColor: colors.surface,
        }}
      >
        {value.trim() ? (
          <Markdown source={value} />
        ) : (
          <Text color="subtle">{t("markdownEditor.empty")}</Text>
        )}
      </View>
    </View>
  );
}
