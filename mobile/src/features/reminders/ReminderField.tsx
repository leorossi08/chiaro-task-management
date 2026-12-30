import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { Button } from "@/ui/Button";
import { Label, Text } from "@/ui/Text";
import { ReminderOptions } from "./ReminderOptions";
import { useReminders } from "./Reminders";

interface ReminderFieldProps {
  due: Date;
  /** Null follows the usual ones of the account. */
  value: number[] | null;
  usual: number[];
  onChange: (reminders: number[] | null) => void;
  /** Gives the due date an hour. */
  onHour: (due: Date) => void;
}

export function ReminderField({ due, value, usual, onChange, onHour }: ReminderFieldProps) {
  const { t } = useTranslation();
  const label = t("tasks.reminder.title");
  const reminders = value ?? usual;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Label>{label}</Label>
        {value ? (
          <Pressable role="button" hitSlop={14} onPress={() => onChange(null)}>
            <Text size={13} color="muted" style={{ textDecorationLine: "underline" }}>
              {t("tasks.reminder.backToUsual")}
            </Text>
          </Pressable>
        ) : (
          <Text size={13} color="subtle">
            {t("tasks.reminder.usual")}
          </Text>
        )}
      </View>
      <ReminderOptions
        label={label}
        value={reminders}
        due={due}
        onChange={onChange}
        onHour={onHour}
      />
      {reminders.length > 0 ? <BlockedNotice /> : null}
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
