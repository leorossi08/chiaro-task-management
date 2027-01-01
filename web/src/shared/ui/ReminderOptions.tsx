import { Bell, Check, Clock, Plus, X } from "lucide-react";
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
import { useTimeFormat } from "../theme/timeFormat";
import { Button } from "./Button";
import { TimePicker } from "./TimePicker";

const FIELD =
  "h-10 sm:h-9 rounded-[8px] border border-line bg-bg px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none";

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

/**
 * The chosen reminders, each with when it arrives, and a clean collapsible picker
 * to add presets or a custom lead time with a live preview.
 */
export function ReminderOptions(props: ReminderOptionsProps) {
  const { label, value, due, timed, disabled, onChange, onHour } = props;
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeUnit, setActiveUnit] = useState<ReminderUnit>("minutes");
  const [writing, setWriting] = useState(false);
  /** Chosen, but waiting for the due date to have an hour. */
  const [waiting, setWaiting] = useState<number | null>(null);
  const shown = shownReminders(value, timed);
  const full = shown.length >= MAX_REMINDERS;
  const now = new Date();
  const language = getActiveLanguage();
  const timeFormat = useTimeFormat();

  const nameOf = (minutes: number) => {
    const { key, count } = reminderText(minutes, timed || needsHour(minutes));
    return t(key, { count });
  };

  function toggle(minutes: number) {
    if (!timed && needsHour(minutes)) return setWaiting(minutes);
    setWaiting(null);
    onChange(toggleReminder(shown, minutes));
  }

  const activeLeadGroup = REMINDER_LEADS.find((group) => group.unit === activeUnit) ?? {
    unit: "minutes" as ReminderUnit,
    amounts: [5, 10, 15, 30, 45],
  };

  function chip(minutes: number, text: string) {
    const selected = shown.includes(minutes);
    return (
      <button
        key={minutes}
        type="button"
        aria-label={nameOf(minutes)}
        aria-pressed={selected}
        disabled={disabled || (full && !selected)}
        onClick={() => toggle(minutes)}
        className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed ${
          selected
            ? "border-fg bg-fg text-bg"
            : waiting === minutes
              ? "border-fg bg-hover text-fg"
              : "border-line bg-bg text-muted hover:border-faint hover:text-fg"
        }`}
      >
        {selected ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
        <span>{text}</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {shown.length === 0 ? (
        <p className="rounded-[8px] border border-dashed border-line px-3 py-2.5 text-sm text-muted">
          {t("tasks.reminder.none")}
        </p>
      ) : (
        <ul
          aria-label={label}
          className="flex flex-col divide-y divide-line rounded-[10px] border border-line bg-surface"
        >
          {shown.map((minutes) => {
            const at = due && reminderTime(due, minutes, timed);
            const past = at !== null && at <= now;
            return (
              <li key={minutes} className="flex min-h-11 items-center gap-2.5 pl-3 pr-1">
                <Bell className={`h-4 w-4 shrink-0 ${past ? "text-subtle" : "text-fg"}`} />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 py-2">
                  <span className={`text-sm font-medium ${past ? "text-subtle" : "text-fg"}`}>
                    {nameOf(minutes)}
                  </span>
                  {at ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <span>{formatReminderTime(at, language, timeFormat === "12h")}</span>
                      {past ? (
                        <span className="rounded bg-danger-bg px-1.5 py-0.5 font-mono text-[10px] text-danger">
                          {t("tasks.reminder.past")}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={t("tasks.reminder.remove", { reminder: nameOf(minutes) })}
                  onClick={() => onChange(toggleReminder(shown, minutes))}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!pickerOpen ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled || full}
            aria-expanded={false}
            onClick={() => setPickerOpen(true)}
            className="inline-flex h-10 sm:h-9 flex-1 items-center justify-between gap-2 rounded-[8px] border border-dashed border-line-strong bg-surface/60 px-3 text-sm text-muted transition-colors hover:border-faint hover:bg-surface hover:text-fg cursor-pointer touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4 shrink-0" />
              <span>
                {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.addMore")}
              </span>
            </span>
            <span className="font-mono text-xs text-subtle">
              {shown.length}/{MAX_REMINDERS}
            </span>
          </button>
        </div>
      ) : (
        <div
          role="group"
          aria-label={t("tasks.reminder.before")}
          className="flex flex-col gap-3 rounded-[10px] border border-line bg-surface p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-fg">
                {full ? t("tasks.reminder.full", { max: MAX_REMINDERS }) : t("tasks.reminder.before")}
              </span>
              <span className="rounded bg-hover px-1.5 py-0.5 font-mono text-[11px] text-muted">
                {shown.length}/{MAX_REMINDERS}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPickerOpen(false);
                setWriting(false);
              }}
              className="rounded-[6px] px-2 py-1 text-xs font-medium text-muted hover:bg-hover hover:text-fg cursor-pointer touch-manipulation"
            >
              {t("tasks.reminder.done")}
            </button>
          </div>

          {/* Unit tabs */}
          <div
            role="tablist"
            className="grid grid-cols-3 gap-1 rounded-[8px] border border-line bg-bg p-1"
          >
            {REMINDER_LEADS.map(({ unit }) => {
              const selected = activeUnit === unit;
              return (
                <button
                  key={unit}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveUnit(unit)}
                  className={`h-8 rounded-[6px] text-xs font-medium capitalize transition-colors cursor-pointer touch-manipulation ${
                    selected ? "bg-fg text-bg" : "text-muted hover:text-fg"
                  }`}
                >
                  {t(`tasks.reminder.units.${unit}`)}
                </button>
              );
            })}
          </div>

          {/* Quick-add chips for active unit + on-time chip */}
          <div className="flex flex-wrap gap-1.5">
            {chip(0, nameOf(0))}
            {activeLeadGroup.amounts.map((amount) =>
              chip(
                amount * REMINDER_UNITS[activeLeadGroup.unit],
                `${amount} ${t(`tasks.reminder.shortUnits.${activeLeadGroup.unit}`)}`,
              ),
            )}
            <button
              type="button"
              aria-expanded={writing && !full}
              disabled={disabled || full}
              onClick={() => setWriting((prev) => !prev)}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-[8px] border border-dashed px-3 text-xs font-medium transition-colors cursor-pointer touch-manipulation disabled:opacity-40 disabled:cursor-not-allowed ${
                writing && !full
                  ? "border-fg bg-hover text-fg"
                  : "border-line-strong text-muted hover:border-faint hover:text-fg"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("tasks.reminder.other")}
            </button>
          </div>

          {writing && !full ? (
            <OtherTime
              defaultUnit={activeUnit}
              due={due}
              timed={timed}
              disabled={disabled}
              nameOf={nameOf}
              onCancel={() => setWriting(false)}
              onAdd={(minutes) => {
                if (!shown.includes(minutes)) toggle(minutes);
                setWriting(false);
              }}
            />
          ) : null}
        </div>
      )}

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
      className="flex flex-col gap-2.5 rounded-[10px] border border-fg bg-surface p-3"
    >
      <p className="flex items-center gap-2 text-sm text-fg">
        <Clock className="h-4 w-4 shrink-0 text-muted" />
        <span>{text}</span>
      </p>
      <TimePicker
        ariaLabel={t("tasks.reminder.hour")}
        value={hour}
        onChange={setHour}
        clearable={false}
        defaultOpen
      />
      <Button
        variant="primary"
        size="sm"
        disabled={!hour}
        onClick={() => onChoose(hour)}
        className="w-full"
      >
        {t("tasks.reminder.useHour")}
      </Button>
    </div>
  );
}

interface OtherTimeProps {
  defaultUnit: ReminderUnit;
  due: Date | null;
  timed: boolean;
  disabled?: boolean;
  nameOf: (minutes: number) => string;
  onCancel: () => void;
  onAdd: (minutes: number) => void;
}

function OtherTime({ defaultUnit, due, timed, disabled, nameOf, onCancel, onAdd }: OtherTimeProps) {
  const { t } = useTranslation();
  const timeFormat = useTimeFormat();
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
    <div
      ref={(box) => box?.scrollIntoView?.({ block: "nearest" })}
      className="flex flex-col gap-2.5 rounded-[8px] border border-line-strong bg-bg p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          inputMode="numeric"
          maxLength={5}
          placeholder="20"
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
          className={`${FIELD} w-20 font-mono text-center`}
        />
        <select
          aria-label={t("tasks.reminder.unit")}
          value={unit}
          onChange={(e) => {
            setUnit(e.target.value as ReminderUnit);
            setWrong(false);
          }}
          className={`${FIELD} min-w-0 flex-1`}
        >
          {(Object.keys(REMINDER_UNITS) as ReminderUnit[]).map((value) => (
            <option key={value} value={value}>
              {t(`tasks.reminder.units.${value}`)}
            </option>
          ))}
        </select>
      </div>

      {parsed !== null ? (
        <div className="flex items-center gap-2 rounded-[6px] bg-surface px-2.5 py-1.5 text-xs text-muted">
          <Bell className="h-3.5 w-3.5 shrink-0 text-fg" />
          <span className="font-medium text-fg">{nameOf(parsed)}</span>
          {previewAt ? (
            <span className={`ml-auto ${previewPast ? "text-danger" : "text-muted"}`}>
              {formatReminderTime(previewAt, getActiveLanguage(), timeFormat === "12h")}
              {previewPast ? ` · ${t("tasks.reminder.past")}` : ""}
            </span>
          ) : null}
        </div>
      ) : null}

      {wrong ? <p className="text-xs text-danger">{t("tasks.reminder.wrong")}</p> : null}

      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button variant="primary" size="sm" onClick={add} disabled={disabled}>
          {t("tasks.reminder.add")}
        </Button>
      </div>
    </div>
  );
}
