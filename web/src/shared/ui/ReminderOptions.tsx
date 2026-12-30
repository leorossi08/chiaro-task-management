import { Bell, Plus, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getActiveLanguage } from "../i18n";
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
} from "../lib/reminder";
import { Button } from "./Button";

const FIELD =
  "h-11 sm:h-9 rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none";

interface ReminderOptionsProps {
  label: string;
  value: number[];
  /** Null for the usual reminders of the account, which have no date of their own. */
  due: Date | null;
  /** Whether the due date has an hour. */
  timed: boolean;
  disabled?: boolean;
  onChange: (value: number[]) => void;
  /** Gives the due date an hour, as in 14:30. */
  onHour?: (hour: string) => void;
}

/** The chosen reminders, each with when it arrives, and below them the times one tap adds. */
export function ReminderOptions(props: ReminderOptionsProps) {
  const { label, value, due, timed, disabled, onChange, onHour } = props;
  const { t } = useTranslation();
  const [writing, setWriting] = useState(false);
  /** Chosen, but waiting for the due date to have an hour. */
  const [waiting, setWaiting] = useState<number | null>(null);
  const shown = shownReminders(value, timed);
  const full = shown.length >= MAX_REMINDERS;
  const now = new Date();

  const nameOf = (minutes: number) => {
    const { key, count } = reminderText(minutes, timed || needsHour(minutes));
    return t(key, { count });
  };

  function toggle(minutes: number) {
    if (!timed && needsHour(minutes)) return setWaiting(minutes);
    setWaiting(null);
    onChange(toggleReminder(shown, minutes));
  }

  function lead(minutes: number, text: string) {
    const selected = shown.includes(minutes);
    return (
      <button
        key={minutes}
        type="button"
        aria-label={nameOf(minutes)}
        aria-pressed={selected}
        disabled={disabled || (full && !selected)}
        onClick={() => toggle(minutes)}
        className={`h-11 sm:h-9 min-w-0 flex-1 rounded-[8px] border text-sm cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed ${
          selected
            ? "border-fg bg-fg text-bg"
            : waiting === minutes
              ? "border-fg text-fg"
              : "border-line text-muted hover:text-fg"
        }`}
      >
        {text}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {shown.length === 0 ? (
        <p className="text-sm text-muted">{t("tasks.reminder.none")}</p>
      ) : (
        <ul
          aria-label={label}
          className="flex flex-col divide-y divide-line rounded-[8px] border border-line bg-surface"
        >
          {shown.map((minutes) => {
            const at = due && reminderTime(due, minutes, timed);
            const past = at !== null && at <= now;
            return (
              <li key={minutes} className="flex min-h-11 items-center gap-2.5 pl-3">
                <Bell className={`h-4 w-4 shrink-0 ${past ? "text-subtle" : "text-fg"}`} />
                <span className={`text-sm ${past ? "text-subtle" : "text-fg"}`}>
                  {nameOf(minutes)}
                </span>
                {at ? (
                  <span className="ml-auto text-right text-xs text-muted">
                    {formatReminderTime(at, getActiveLanguage())}
                    {past ? (
                      <span className="block text-danger">{t("tasks.reminder.past")}</span>
                    ) : null}
                  </span>
                ) : null}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={t("tasks.reminder.remove", { reminder: nameOf(minutes) })}
                  onClick={() => onChange(toggleReminder(shown, minutes))}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center text-muted hover:text-fg cursor-pointer ${
                    at ? "" : "ml-auto"
                  }`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div
        role="group"
        aria-label={t("tasks.reminder.before")}
        className="mt-1 flex flex-col gap-1.5"
      >
        <p className="text-xs text-muted">
          {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.before")}
        </p>
        {REMINDER_LEADS.map(({ unit, amounts }) => (
          <div key={unit} className="flex items-center gap-1.5">
            <span className="w-15 shrink-0 text-xs text-muted first-letter:uppercase">
              {t(`tasks.reminder.units.${unit}`)}
            </span>
            {amounts.map((amount) => lead(amount * REMINDER_UNITS[unit], String(amount)))}
          </div>
        ))}
        <div className="flex gap-1.5">
          {lead(0, nameOf(0))}
          <button
            type="button"
            aria-expanded={writing && !full}
            disabled={disabled || full}
            onClick={() => setWriting(!writing)}
            className="inline-flex h-11 sm:h-9 flex-1 items-center justify-center gap-1 rounded-[8px] border border-dashed border-line text-sm text-muted hover:text-fg cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("tasks.reminder.other")}
          </button>
        </div>
      </div>

      {writing && !full ? (
        <OtherTime
          disabled={disabled}
          onAdd={(minutes) => {
            if (!shown.includes(minutes)) toggle(minutes);
            setWriting(false);
          }}
        />
      ) : null}
      {waiting !== null && !timed ? (
        <DueHour
          text={t("tasks.reminder.needsHour", { reminder: nameOf(waiting) })}
          onChoose={(hour) => {
            onHour?.(hour);
            onChange(toggleReminder(shown, waiting));
            setWaiting(null);
          }}
        />
      ) : null}
      {timed || waiting !== null ? null : (
        <p className="text-xs text-muted">{t("tasks.reminder.morning")}</p>
      )}
    </div>
  );
}

function DueHour({ text, onChoose }: { text: string; onChoose: (hour: string) => void }) {
  const { t } = useTranslation();
  const [hour, setHour] = useState("09:00");
  return (
    <div
      // It may open below what is visible on a phone.
      ref={(box) => box?.scrollIntoView?.({ block: "nearest" })}
      role="status"
      className="flex flex-col gap-2 rounded-[8px] border border-fg p-3"
    >
      <p className="text-sm text-fg">{text}</p>
      <div className="flex gap-1.5">
        <input
          type="time"
          aria-label={t("tasks.reminder.hour")}
          value={hour}
          onChange={(e) => setHour(e.target.value)}
          className={`${FIELD} min-w-0 flex-1`}
        />
        <Button variant="primary" disabled={!hour} onClick={() => onChoose(hour)}>
          {t("tasks.reminder.useHour")}
        </Button>
      </div>
    </div>
  );
}

function OtherTime(props: { disabled?: boolean; onAdd: (minutes: number) => void }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<ReminderUnit>("minutes");
  const [wrong, setWrong] = useState(false);

  function add() {
    const minutes = readLead(amount, unit);
    if (minutes === null) setWrong(true);
    else props.onAdd(minutes);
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
          className={`${FIELD} w-20`}
        />
        <select
          aria-label={t("tasks.reminder.unit")}
          value={unit}
          onChange={(e) => setUnit(e.target.value as ReminderUnit)}
          className={`${FIELD} min-w-0 flex-1`}
        >
          {(Object.keys(REMINDER_UNITS) as ReminderUnit[]).map((value) => (
            <option key={value} value={value}>
              {t(`tasks.reminder.units.${value}`)}
            </option>
          ))}
        </select>
        <Button onClick={add} disabled={props.disabled}>
          {t("tasks.reminder.add")}
        </Button>
      </div>
      {wrong ? <p className="text-xs text-danger">{t("tasks.reminder.wrong")}</p> : null}
    </div>
  );
}
