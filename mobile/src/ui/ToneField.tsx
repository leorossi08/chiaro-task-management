import { TONES } from "@web/shared/theme/tones";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Label, Text } from "./Text";
import { useColors, useTone } from "./theme";

/** The background tones of both themes, each shown in its own colour. */
export function ToneField() {
  const { t } = useTranslation();
  const colors = useColors();
  const current = useTone();

  return (
    <View style={{ gap: 6 }}>
      <Label>{t("theme.background")}</Label>
      {(["dark", "light"] as const).map((theme) => (
        <View
          key={theme}
          role="radiogroup"
          aria-label={t(`theme.${theme}`)}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
        >
          {TONES[theme].map((tone) => {
            const selected = current.theme === theme && current.tone === tone.id;
            return (
              <Pressable
                key={tone.id}
                role="radio"
                aria-checked={selected}
                onPress={() => current.chooseTone(theme, tone.id)}
                style={{
                  flexBasis: "30%",
                  flexGrow: 1,
                  minHeight: 48,
                  borderRadius: 8,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? colors.fg : colors.lineStrong,
                  backgroundColor: tone.bg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text size={14} style={{ color: tone.fg }}>
                  {t(`theme.tones.${tone.id}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
