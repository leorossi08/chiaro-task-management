import {
  formatReminderTime,
  MAX_REMINDERS,
  needsHour,
  readLead,
  REMINDER_LEADS,
  REMINDER_UNITS,
  reminderText,
  reminderTime,
  shownReminders,
  toggleReminder,
  type ReminderUnit,
} from "@web/shared/lib/reminder";
import Bell from "lucide-react-native/icons/bell";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useLanguage } from "@/i18n";
import { hasTime } from "@/i18n/format";
import { pickDate } from "@/platform/pickDate";
import { Button, IconButton } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

interface ReminderOptionsProps {
  label: string;
  value: number[];
  /** Null for the usual reminders of the account, which have no date of their own. */
  due: Date | null;
  onChange: (value: number[]) => void;
  /** Gives the due date an hour. */
  onHour?: (due: Date) => void;
}

/** The chosen reminders, each with when it arrives, and below them the times one tap adds. */
export function ReminderOptions({ label, value, due, onChange, onHour }: ReminderOptionsProps) {
  const { t } = useTranslation();
  const [writing, setWriting] = useState(false);
  /** Chosen, but waiting for the due date to have an hour. */
  const [waiting, setWaiting] = useState<number | null>(null);
  const timed = due === null || hasTime(due);
  const shown = shownReminders(value, timed);
  const full = shown.length >= MAX_REMINDERS;

  const nameOf = (minutes: number) => {
    const { key, count } = reminderText(minutes, timed || needsHour(minutes));
    return t(key, { count });
  };

  function toggle(minutes: number) {
    if (!timed && needsHour(minutes)) {
      setWaiting(minutes);
      void chooseHour(minutes);
      return;
    }
    setWaiting(null);
    onChange(toggleReminder(shown, minutes));
  }

  async function chooseHour(minutes: number) {
    if (!due) return;
    const suggestion = new Date(due);
    suggestion.setHours(9, 0, 0, 0);
    const picked = await pickDate("time", suggestion);
    if (!picked) return;
    const next = new Date(due);
    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    onHour?.(next);
    onChange(toggleReminder(shown, minutes));
    setWaiting(null);
  }

  const lead = (minutes: number, text: string) => (
    <Lead
      key={minutes}
      text={text}
      label={nameOf(minutes)}
      selected={shown.includes(minutes)}
      waiting={minutes === waiting}
      disabled={full && !shown.includes(minutes)}
      onPress={() => toggle(minutes)}
    />
  );

  return (
    <View style={{ gap: 8 }}>
      {shown.length === 0 ? (
        <Text color="muted">{t("tasks.reminder.none")}</Text>
      ) : (
        <View role="list" aria-label={label} style={{ gap: 4 }}>
          {shown.map((minutes) => (
            <Chosen
              key={minutes}
              name={nameOf(minutes)}
              at={due && reminderTime(due, minutes, timed)}
              onRemove={() => onChange(toggleReminder(shown, minutes))}
            />
          ))}
        </View>
      )}

      <Text size={13} color="muted" style={{ marginTop: 4 }}>
        {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.before")}
      </Text>
      {REMINDER_LEADS.map(({ unit, amounts }) => (
        <View key={unit} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text size={13} color="muted" style={{ width: 60, textTransform: "capitalize" }}>
            {t(`tasks.reminder.units.${unit}`)}
          </Text>
          {amounts.map((amount) => lead(amount * REMINDER_UNITS[unit], String(amount)))}
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: 6 }}>
        {lead(0, nameOf(0))}
        <Lead
          dashed
          text={`+ ${t("tasks.reminder.other")}`}
          label={t("tasks.reminder.other")}
          disabled={full}
          onPress={() => setWriting(!writing)}
        />
      </View>

      {writing && !full ? (
        <OtherTime
          onAdd={(minutes) => {
            if (!shown.includes(minutes)) toggle(minutes);
            setWriting(false);
          }}
        />
      ) : null}
      {waiting !== null && !timed ? (
        <NeedsHour
          text={t("tasks.reminder.needsHour", { reminder: nameOf(waiting) })}
          onPress={() => void chooseHour(waiting)}
        />
      ) : null}
      {timed || waiting !== null ? null : (
        <Text size={13} color="muted">
          {t("tasks.reminder.morning")}
        </Text>
      )}
    </View>
  );
}

function Chosen({ name, at, onRemove }: { name: string; at: Date | null; onRemove: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const past = at !== null && at <= new Date();
  return (
    <View
      role="listitem"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Bell size={16} color={past ? colors.subtle : colors.fg} />
      <View style={{ flex: 1, paddingVertical: 6 }}>
        <Text size={15} color={past ? "subtle" : "fg"}>
          {name}
        </Text>
        {at ? (
          <Text size={13} color={past ? "danger" : "muted"}>
            {formatReminderTime(at, language)}
            {past ? ` · ${t("tasks.reminder.past")}` : ""}
          </Text>
        ) : null}
      </View>
      <IconButton icon={X} label={t("tasks.reminder.remove", { reminder: name })} onPress={onRemove} />
    </View>
  );
}

interface LeadProps {
  text: string;
  label: string;
  selected?: boolean;
  waiting?: boolean;
  dashed?: boolean;
  disabled: boolean;
  onPress: () => void;
}

function Lead({ text, label, selected, waiting, dashed, disabled, onPress }: LeadProps) {
  const colors = useColors();
  return (
    <Pressable
      role={dashed ? "button" : "checkbox"}
      aria-label={label}
      aria-checked={dashed ? undefined : Boolean(selected)}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 48,
        borderRadius: 8,
        borderWidth: 1,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: selected || waiting ? colors.fg : colors.line,
        backgroundColor: selected ? colors.fg : "transparent",
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text size={15} color={selected ? "bg" : waiting ? "fg" : "muted"}>
        {text}
      </Text>
    </Pressable>
  );
}

function NeedsHour({ text, onPress }: { text: string; onPress: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View
      role="status"
      style={{ gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.fg }}
    >
      <Text>{text}</Text>
      <Button variant="primary" label={t("tasks.reminder.hour")} onPress={onPress} />
    </View>
  );
}

function OtherTime({ onAdd }: { onAdd: (minutes: number) => void }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<ReminderUnit>("minutes");
  const [wrong, setWrong] = useState(false);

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
        options={(Object.keys(REMINDER_UNITS) as ReminderUnit[]).map((value) => ({
          value,
          label: t(`tasks.reminder.units.${value}`),
        }))}
        onChange={setUnit}
      />
      <ErrorText>{wrong ? t("tasks.reminder.wrong") : null}</ErrorText>
      <Button label={t("tasks.reminder.add")} onPress={add} />
    </View>
  );
}
