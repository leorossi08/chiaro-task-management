import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  MAX_REMINDERS,
  readLead,
  REMINDER_UNITS,
  reminderOptions,
  reminderText,
  shownReminders,
  toggleReminder,
  type ReminderUnit,
} from "../lib/reminder";
import { Button } from "./Button";

interface ReminderOptionsProps {
  label: string;
  value: number[];
  /** Whether the due date has an hour. */
  timed: boolean;
  disabled?: boolean;
  onChange: (value: number[]) => void;
}

/** Buttons that stay pressed, one for each reminder, and a place to write any other time. */
export function ReminderOptions({ label, value, timed, disabled, onChange }: ReminderOptionsProps) {
  const { t } = useTranslation();
  const [writing, setWriting] = useState(false);
  const shown = shownReminders(value, timed);
  const full = shown.length >= MAX_REMINDERS;
  const chip =
    "inline-flex h-11 sm:h-9 items-center gap-1 rounded-[8px] border px-3 text-sm cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {reminderOptions(shown, timed).map((minutes) => {
          const { key, count } = reminderText(minutes, timed);
          const selected = shown.includes(minutes);
          return (
            <button
              key={minutes}
              type="button"
              aria-pressed={selected}
              disabled={disabled || (full && !selected)}
              onClick={() => onChange(toggleReminder(shown, minutes))}
              className={`${chip} ${
                selected ? "border-fg bg-fg text-bg" : "border-line text-muted hover:text-fg"
              }`}
            >
              {t(key, { count })}
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={writing && !full}
          disabled={disabled || full}
          onClick={() => setWriting(!writing)}
          className={`${chip} border-dashed border-line text-muted hover:text-fg`}
        >
          <Plus className="h-3.5 w-3.5" />
          {t("tasks.reminder.other")}
        </button>
      </div>
      {writing && !full ? (
        <OtherTime
          timed={timed}
          disabled={disabled}
          onAdd={(minutes) => {
            if (!shown.includes(minutes)) onChange(toggleReminder(shown, minutes));
            setWriting(false);
          }}
        />
      ) : null}
      <p className="text-xs text-muted">
        {shown.length === 0
          ? t("tasks.reminder.none")
          : t("tasks.reminder.chosen", { chosen: shown.length, max: MAX_REMINDERS })}
      </p>
    </div>
  );
}

interface OtherTimeProps {
  timed: boolean;
  disabled?: boolean;
  onAdd: (minutes: number) => void;
}

function OtherTime({ timed, disabled, onAdd }: OtherTimeProps) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const [chosenUnit, setUnit] = useState<ReminderUnit>("minutes");
  const [wrong, setWrong] = useState(false);
  const unit = timed ? chosenUnit : "days";
  const units = timed ? (Object.keys(REMINDER_UNITS) as ReminderUnit[]) : (["days"] as const);
  const field =
    "h-11 sm:h-9 rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none";

  function add() {
    const minutes = readLead(amount, unit);
    if (minutes === null) setWrong(true);
    else onAdd(minutes);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <input
          autoFocus
          inputMode="numeric"
          maxLength={5}
          aria-label={t("tasks.reminder.amount")}
          aria-invalid={wrong}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setWrong(false);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            // The form around it would save the task.
            e.preventDefault();
            add();
          }}
          className={`${field} w-20`}
        />
        <select
          aria-label={t("tasks.reminder.unit")}
          value={unit}
          onChange={(e) => setUnit(e.target.value as ReminderUnit)}
          className={`${field} min-w-0 flex-1`}
        >
          {units.map((value) => (
            <option key={value} value={value}>
              {t(`tasks.reminder.units.${value}`)}
            </option>
          ))}
        </select>
        <Button onClick={add} disabled={disabled}>
          {t("tasks.reminder.add")}
        </Button>
      </div>
      {wrong ? <p className="text-xs text-danger">{t("tasks.reminder.wrong")}</p> : null}
    </div>
  );
}
