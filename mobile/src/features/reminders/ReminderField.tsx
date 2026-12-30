import { reminderOptions } from "@web/shared/lib/reminder";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import type { ReminderChoice } from "@/data/types";
import { hasTime } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { Text } from "@/ui/Text";
import { useReminders } from "./Reminders";

interface ReminderFieldProps {
  due: Date;
  value: ReminderChoice;
  onChange: (choice: ReminderChoice) => void;
}

export function ReminderField({ due, value, onChange }: ReminderFieldProps) {
  const { t } = useTranslation();
  const options = reminderOptions(hasTime(due)).map((option) => ({
    value: option.value,
    label: t(option.labelKey),
  }));
  const shown = options.some((option) => option.value === value) ? value : "onTime";
  return (
    <View style={{ gap: 8 }}>
      <Choice
        wrap
        label={t("tasks.reminder.label")}
        value={shown}
        options={options}
        onChange={onChange}
      />
      {value === "off" ? null : <BlockedNotice />}
    </View>
  );
}

/** Appears only when the phone will not show the reminders. */
export function BlockedNotice() {
  const { t } = useTranslation();
  const { permission } = useReminders();
  if (permission !== "blocked") return null;
  return (
    <View style={{ gap: 8 }}>
      <Text size={14} color="danger">
        {t("mobile.reminders.blocked")}
      </Text>
      <Button
        label={t("mobile.reminders.settings")}
        onPress={() => void Linking.openSettings()}
      />
    </View>
  );
}
