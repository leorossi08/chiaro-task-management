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
import Check from "lucide-react-native/icons/check";
import Plus from "lucide-react-native/icons/plus";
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

/**
 * The chosen reminders, each with when it arrives, and a collapsible picker
 * with unit tabs, clearly labeled chips, and a custom time composer with live preview.
 */
export function ReminderOptions({ label, value, due, onChange, onHour }: ReminderOptionsProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeUnit, setActiveUnit] = useState<ReminderUnit>("minutes");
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

  const activeLeadGroup = REMINDER_LEADS.find((group) => group.unit === activeUnit) ?? {
    unit: "minutes" as ReminderUnit,
    amounts: [5, 10, 15, 30, 45],
  };

  const chip = (minutes: number, text: string) => (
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
    <View style={{ gap: 10 }}>
      {shown.length === 0 ? (
        <View
          style={{
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 8,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: colors.line,
          }}
        >
          <Text size={14} color="muted">
            {t("tasks.reminder.none")}
          </Text>
        </View>
      ) : (
        <View role="list" aria-label={label} style={{ gap: 6 }}>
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

      {!pickerOpen ? (
        <Pressable
          role="button"
          aria-expanded={false}
          aria-disabled={full}
          disabled={full}
          onPress={() => setPickerOpen(true)}
          style={{
            minHeight: 48,
            paddingHorizontal: 14,
            borderRadius: 8,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: colors.lineStrong,
            backgroundColor: colors.surface,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            opacity: full ? 0.5 : 1,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <Plus size={16} color={colors.muted} />
            <Text size={14} color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.addMore")}
            </Text>
          </View>
          <Text size={12} font="mono" color="subtle">
            {shown.length}/{MAX_REMINDERS}
          </Text>
        </Pressable>
      ) : (
        <View
          style={{
            gap: 12,
            padding: 12,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
              <Text size={13} font="medium" style={{ flexShrink: 1 }}>
                {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.before")}
              </Text>
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingVertical: 2,
                  borderRadius: 4,
                  backgroundColor: colors.hover,
                }}
              >
                <Text size={11} font="mono" color="muted">
                  {shown.length}/{MAX_REMINDERS}
                </Text>
              </View>
            </View>
            <Pressable
              role="button"
              onPress={() => {
                setPickerOpen(false);
                setWriting(false);
              }}
              hitSlop={8}
              style={{ paddingHorizontal: 8, paddingVertical: 4 }}
            >
              <Text size={13} font="medium" color="muted">
                {t("tasks.reminder.done")}
              </Text>
            </Pressable>
          </View>

          {/* Unit tabs */}
          <View
            role="tablist"
            style={{
              flexDirection: "row",
              gap: 4,
              padding: 4,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.bg,
            }}
          >
            {REMINDER_LEADS.map(({ unit }) => {
              const selected = activeUnit === unit;
              return (
                <Pressable
                  key={unit}
                  role="tab"
                  aria-selected={selected}
                  onPress={() => setActiveUnit(unit)}
                  style={{
                    flex: 1,
                    minHeight: 36,
                    borderRadius: 6,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected ? colors.fg : "transparent",
                  }}
                >
                  <Text
                    size={13}
                    font="medium"
                    color={selected ? "bg" : "muted"}
                    style={{ textTransform: "capitalize" }}
                  >
                    {t(`tasks.reminder.units.${unit}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Preset chips for active unit */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {chip(0, nameOf(0))}
            {activeLeadGroup.amounts.map((amount) =>
              chip(
                amount * REMINDER_UNITS[activeLeadGroup.unit],
                `${amount} ${t(`tasks.reminder.shortUnits.${activeLeadGroup.unit}`)}`,
              ),
            )}
            <Lead
              dashed
              active={writing && !full}
              text={`+ ${t("tasks.reminder.other")}`}
              label={t("tasks.reminder.other")}
              disabled={full}
              onPress={() => setWriting((prev) => !prev)}
            />
          </View>

          {writing && !full ? (
            <OtherTime
              defaultUnit={activeUnit}
              due={due}
              timed={timed}
              nameOf={nameOf}
              onCancel={() => setWriting(false)}
              onAdd={(minutes) => {
                if (!shown.includes(minutes)) toggle(minutes);
                setWriting(false);
              }}
            />
          ) : null}
        </View>
      )}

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
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Bell size={16} color={past ? colors.subtle : colors.fg} />
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text size={15} font="medium" color={past ? "subtle" : "fg"}>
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
  active?: boolean;
  disabled: boolean;
  onPress: () => void;
}

function Lead({ text, label, selected, waiting, dashed, active, disabled, onPress }: LeadProps) {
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
        minHeight: 40,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderStyle: dashed ? "dashed" : "solid",
        borderColor: selected || waiting || active ? colors.fg : colors.line,
        backgroundColor: selected ? colors.fg : active ? colors.hover : colors.bg,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      {selected ? <Check size={14} color={colors.bg} /> : null}
      <Text size={13} font="medium" color={selected ? "bg" : waiting || active ? "fg" : "muted"}>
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
      style={{ gap: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.fg }}
    >
      <Text>{text}</Text>
      <Button variant="primary" label={t("tasks.reminder.hour")} onPress={onPress} />
    </View>
  );
}

interface OtherTimeProps {
  defaultUnit: ReminderUnit;
  due: Date | null;
  timed: boolean;
  nameOf: (minutes: number) => string;
  onCancel: () => void;
  onAdd: (minutes: number) => void;
}

function OtherTime({ defaultUnit, due, timed, nameOf, onCancel, onAdd }: OtherTimeProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<ReminderUnit>(defaultUnit);
  const [wrong, setWrong] = useState(false);

  const parsed = readLead(amount, unit);
  const previewAt =
    parsed !== null && due ? reminderTime(due, parsed, timed || needsHour(parsed)) : null;
  const previewPast = previewAt !== null && previewAt <= new Date();

  function add() {
    const minutes = readLead(amount, unit);
    if (minutes === null) setWrong(true);
    else onAdd(minutes);
  }

  return (
    <View
      style={{
        gap: 12,
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.lineStrong,
        backgroundColor: colors.bg,
      }}
    >
      <Field
        label={t("tasks.reminder.amount")}
        placeholder="20"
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
        onChange={(next) => {
          setUnit(next);
          setWrong(false);
        }}
      />
      {parsed !== null ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 10,
            paddingVertical: 8,
            borderRadius: 6,
            backgroundColor: colors.surface,
          }}
        >
          <Bell size={14} color={colors.fg} />
          <Text size={13} font="medium" style={{ flex: 1 }}>
            {nameOf(parsed)}
          </Text>
          {previewAt ? (
            <Text size={12} color={previewPast ? "danger" : "muted"}>
              {formatReminderTime(previewAt, language)}
              {previewPast ? ` · ${t("tasks.reminder.past")}` : ""}
            </Text>
          ) : null}
        </View>
      ) : null}
      <ErrorText>{wrong ? t("tasks.reminder.wrong") : null}</ErrorText>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button label={t("common.cancel")} onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button variant="primary" label={t("tasks.reminder.add")} onPress={add} />
        </View>
      </View>
    </View>
  );
}
