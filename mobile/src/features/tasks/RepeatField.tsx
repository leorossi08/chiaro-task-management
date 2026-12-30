import { REPEAT_KINDS, weekdayName, type RepeatChoice } from "@web/shared/lib/repeat";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useLanguage } from "@/i18n";
import { Choice } from "@/ui/Choice";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

interface RepeatFieldProps {
  value: RepeatChoice;
  due: Date;
  onChange: (value: RepeatChoice) => void;
}

export function RepeatField({ value, due, onChange }: RepeatFieldProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const chosen = value.weekdays.length > 0 ? value.weekdays : [due.getDay()];

  function toggle(day: number) {
    const weekdays = chosen.includes(day) ? chosen.filter((d) => d !== day) : [...chosen, day];
    if (weekdays.length > 0) onChange({ ...value, weekdays });
  }

  return (
    <View style={{ gap: 8 }}>
      <Choice
        wrap
        label={t("tasks.repeat.label")}
        value={value.kind ?? "none"}
        options={(["none", ...REPEAT_KINDS] as const).map((kind) => ({
          value: kind,
          label: t(`tasks.repeat.${kind}`),
        }))}
        onChange={(kind) => onChange({ ...value, kind: kind === "none" ? null : kind })}
      />
      {value.kind === "weekly" ? (
        <View
          role="group"
          aria-label={t("tasks.repeat.weekdays")}
          style={{ flexDirection: "row", gap: 4 }}
        >
          {[0, 1, 2, 3, 4, 5, 6].map((day) => {
            const selected = chosen.includes(day);
            return (
              <Pressable
                key={day}
                role="checkbox"
                aria-checked={selected}
                aria-label={weekdayName(day, language, "long")}
                onPress={() => toggle(day)}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: selected ? colors.fg : colors.line,
                  backgroundColor: selected ? colors.fg : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text size={12} color={selected ? "bg" : "muted"}>
                  {weekdayName(day, language)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
