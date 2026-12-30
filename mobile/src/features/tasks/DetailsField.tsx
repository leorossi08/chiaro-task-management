import type { Format } from "@web/shared/lib/formatMarkdown";
import { linkAddress } from "@web/shared/lib/linkAddress";
import Check from "lucide-react-native/icons/check";
import Unlink from "lucide-react-native/icons/unlink";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { IconButton } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Label, Text } from "@/ui/Text";
import { useColors, useFontSize } from "@/ui/theme";
import { FormatToolbar, MAX_LENGTH } from "./FormatToolbar";
import { RawDetailsField } from "./RawDetailsField";
import VisualEditor, { type VisualEditorRef } from "./VisualEditor";

/** Taller than this, the text scrolls inside its box and the cursor stays in view. */
const HEIGHT = { min: 140, max: 320 };

interface DetailsFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Opens on the formatted text when it has to fall back to the raw one. */
  formatted: boolean;
}

/** The details of a task, edited as they will look and saved as Markdown. */
export function DetailsField(props: DetailsFieldProps) {
  const { value, onChange } = props;
  const { t } = useTranslation();
  const colors = useColors();
  const { fontScale } = useFontSize();
  const editor = useRef<VisualEditorRef>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [active, setActive] = useState<string[]>([]);
  const [href, setHref] = useState("");
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [height, setHeight] = useState(HEIGHT.min);

  // What the editor itself wrote must not be sent back to it: by the time it arrived, the
  // person could have typed more. Only a text from outside gets a new number.
  const written = useRef(value);
  const [text, setText] = useState({ markdown: value, revision: 0 });
  useEffect(() => {
    if (value === written.current) return;
    written.current = value;
    setText(({ revision }) => ({ markdown: value, revision: revision + 1 }));
  }, [value]);

  if (unsupported) {
    return (
      <View style={{ gap: 6 }}>
        <RawDetailsField {...props} />
        <Text size={12} color="muted">
          {t("markdownEditor.unsupported")}
        </Text>
      </View>
    );
  }

  function format(kind: Format) {
    if (kind === "link") setLinkDraft((open) => (open === null ? href : null));
    else editor.current?.format(kind);
  }

  function applyLink() {
    const address = linkAddress(linkDraft ?? "");
    if (address) editor.current?.setLink(address);
    setLinkDraft(null);
  }

  return (
    <View style={{ gap: 6 }}>
      <Label>{t("tasks.form.descriptionLabel")}</Label>
      <View
        style={{
          borderWidth: 1,
          borderRadius: 8,
          borderColor: focused ? colors.fg : colors.line,
          backgroundColor: colors.surface,
          overflow: "hidden",
        }}
      >
        <View style={{ borderBottomWidth: 1, borderColor: colors.line, padding: 2 }}>
          <FormatToolbar onFormat={format} active={active} />
        </View>
        <View style={{ height }}>
          <VisualEditor
            ref={editor}
            markdown={text.markdown}
            revision={text.revision}
            label={t("tasks.form.descriptionLabel")}
            placeholder={t("details.placeholder")}
            checklistLabel={t("markdownEditor.formats.checklist")}
            colors={{
              fg: colors.fg,
              muted: colors.muted,
              subtle: colors.subtle,
              line: colors.line,
              hover: colors.hover,
              surface: colors.surface,
            }}
            fontSize={Math.round(16 * fontScale * 10) / 10}
            onChange={async (next: string) => {
              written.current = next;
              onChange(next);
            }}
            onState={async (formats: string[], link: string) => {
              setActive(formats);
              setHref(link);
            }}
            onHeight={async (content: number) =>
              setHeight(Math.min(HEIGHT.max, Math.max(HEIGHT.min, Math.ceil(content))))
            }
            onFocusChange={async (next: boolean) => setFocused(next)}
            onUnsupported={async () => setUnsupported(true)}
            dom={{
              // The same web view as the handwritten notes.
              useExpoDOMWebView: false,
              style: { backgroundColor: "transparent" },
              nestedScrollEnabled: true,
              overScrollMode: "never",
              textZoom: 100,
            }}
          />
        </View>
      </View>
      {linkDraft === null ? null : (
        <Field
          label={t("markdownEditor.linkAddress")}
          value={linkDraft}
          onChangeText={setLinkDraft}
          onSubmitEditing={applyLink}
          placeholder="https://"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          autoFocus
          trailing={
            <>
              <IconButton icon={Check} label={t("markdownEditor.linkApply")} onPress={applyLink} />
              {active.includes("link") ? (
                <IconButton
                  icon={Unlink}
                  label={t("markdownEditor.linkRemove")}
                  onPress={() => {
                    editor.current?.setLink("");
                    setLinkDraft(null);
                  }}
                />
              ) : null}
            </>
          }
        />
      )}
      {value.length > MAX_LENGTH ? (
        <Text role="alert" size={12} color="danger">
          {t("markdownEditor.tooLong", { max: MAX_LENGTH })}
        </Text>
      ) : null}
    </View>
  );
}
