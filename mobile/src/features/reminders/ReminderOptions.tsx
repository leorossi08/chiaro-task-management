import {
  MAX_REMINDERS,
  readLead,
  REMINDER_UNITS,
  reminderOptions,
  reminderText,
  shownReminders,
  toggleReminder,
  type ReminderUnit,
} from "@web/shared/lib/reminder";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

interface ReminderOptionsProps {
  label: string;
  value: number[];
  /** Whether the due date has an hour. */
  timed: boolean;
  onChange: (value: number[]) => void;
}

/** Any of them can be on at the same time, and any other time can be written. */
export function ReminderOptions({ label, value, timed, onChange }: ReminderOptionsProps) {
  const { t } = useTranslation();
  const [writing, setWriting] = useState(false);
  const shown = shownReminders(value, timed);
  const full = shown.length >= MAX_REMINDERS;

  return (
    <View style={{ gap: 8 }}>
      <View
        role="group"
        aria-label={label}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {reminderOptions(shown, timed).map((minutes) => {
          const { key, count } = reminderText(minutes, timed);
          const selected = shown.includes(minutes);
          return (
            <Toggle
              key={minutes}
              role="checkbox"
              label={t(key, { count })}
              selected={selected}
              disabled={full && !selected}
              onPress={() => onChange(toggleReminder(shown, minutes))}
            />
          );
        })}
        <Toggle
          role="button"
          label={`+ ${t("tasks.reminder.other")}`}
          selected={false}
          disabled={full}
          onPress={() => setWriting(!writing)}
        />
      </View>
      {writing && !full ? (
        <OtherTime
          timed={timed}
          onAdd={(minutes) => {
            if (!shown.includes(minutes)) onChange(toggleReminder(shown, minutes));
            setWriting(false);
          }}
        />
      ) : null}
      <Text size={13} color="muted">
        {shown.length === 0
          ? t("tasks.reminder.none")
          : t("tasks.reminder.chosen", { chosen: shown.length, max: MAX_REMINDERS })}
      </Text>
    </View>
  );
}

interface ToggleProps {
  role: "checkbox" | "button";
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}

function Toggle({ role, label, selected, disabled, onPress }: ToggleProps) {
  const colors = useColors();
  return (
    <Pressable
      role={role}
      aria-checked={role === "checkbox" ? selected : undefined}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 48,
        paddingHorizontal: 14,
        borderRadius: 8,
        borderWidth: 1,
        borderStyle: role === "button" ? "dashed" : "solid",
        borderColor: selected ? colors.fg : colors.line,
        backgroundColor: selected ? colors.fg : "transparent",
        justifyContent: "center",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text size={14} color={selected ? "bg" : "muted"}>
        {label}
      </Text>
    </Pressable>
  );
}

function OtherTime({ timed, onAdd }: { timed: boolean; onAdd: (minutes: number) => void }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const [chosenUnit, setUnit] = useState<ReminderUnit>("minutes");
  const [wrong, setWrong] = useState(false);
  const unit = timed ? chosenUnit : "days";
  const units = timed ? (Object.keys(REMINDER_UNITS) as ReminderUnit[]) : (["days"] as const);

  function add() {
    const minutes = readLead(amount, unit);
    if (minutes === null) setWrong(true);
    else onAdd(minutes);
  }

  return (
    <View style={{ gap: 12, marginVertical: 4 }}>
      <Field
        label={t("tasks.reminder.amount")}
        value={amount}
        onChangeText={(text) => {
          setAmount(text);
          setWrong(false);
        }}
        onSubmitEditing={add}
        keyboardType="number-pad"
        maxLength={5}
        autoFocus
      />
      <Choice
        label={t("tasks.reminder.unit")}
        value={unit}
        options={units.map((value) => ({ value, label: t(`tasks.reminder.units.${value}`) }))}
        onChange={setUnit}
      />
      <ErrorText>{wrong ? t("tasks.reminder.wrong") : null}</ErrorText>
      <Button label={t("tasks.reminder.add")} onPress={add} />
    </View>
  );
}
