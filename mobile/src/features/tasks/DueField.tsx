import { useTranslation } from "react-i18next";
import { View } from "react-native";
import X from "lucide-react-native/icons/x";
import { useLanguage } from "@/i18n";
import { END_OF_DAY, formatTime, hasTime } from "@/i18n/format";
import { pickDate } from "@/platform/pickDate";
import { Button, IconButton } from "@/ui/Button";
import { Label } from "@/ui/Text";

interface DueFieldProps {
  value: Date | null;
  onChange: (value: Date | null) => void;
}

/** A date, and an hour if the person wants one. Without it the task is due by the end of the day. */
export function DueField({ value, onChange }: DueFieldProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const withTime = value !== null && hasTime(value);

  async function chooseDate() {
    const picked = await pickDate("date", value ?? new Date());
    if (!picked) return;
    const { hours, minutes } = END_OF_DAY;
    picked.setHours(value?.getHours() ?? hours, value?.getMinutes() ?? minutes, 0, 0);
    onChange(picked);
  }

  async function chooseTime() {
    if (!value) return;
    const suggestion = new Date(value);
    if (!withTime) suggestion.setHours(9, 0, 0, 0);
    const picked = await pickDate("time", suggestion);
    if (!picked) return;
    const next = new Date(value);
    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    onChange(next);
  }

  function clearTime() {
    if (!value) return;
    const next = new Date(value);
    next.setHours(END_OF_DAY.hours, END_OF_DAY.minutes, 0, 0);
    onChange(next);
  }

  const date = value
    ? new Intl.DateTimeFormat(language, { day: "2-digit", month: "short", year: "numeric" }).format(value)
    : t("mobile.form.noDate");

  return (
    <View style={{ gap: 6 }}>
      <Label>{t("mobile.form.due")}</Label>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            label={date}
            aria-label={`${t("tasks.form.dueDateLabel")}: ${date}`}
            onPress={() => void chooseDate()}
          />
        </View>
        {value ? (
          <IconButton icon={X} label={t("mobile.form.clearDue")} onPress={() => onChange(null)} />
        ) : null}
      </View>
      {value ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button
              label={withTime ? formatTime(value, language) : t("mobile.form.noTime")}
              onPress={() => void chooseTime()}
            />
          </View>
          {withTime ? (
            <IconButton icon={X} label={t("mobile.form.clearTime")} onPress={clearTime} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
