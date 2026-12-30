import { useTranslation } from "react-i18next";
import { reminderLabel, reminderOptions, type ReminderChoice } from "../../shared/lib/reminder";

interface ReminderFieldProps {
  /** Null follows the usual choice of the account. */
  value: ReminderChoice | null;
  usual: ReminderChoice;
  /** Whether the due date has an hour. */
  timed: boolean;
  onChange: (value: ReminderChoice | null) => void;
}

export function ReminderField({ value, usual, timed, onChange }: ReminderFieldProps) {
  const { t } = useTranslation();
  const options = reminderOptions(timed);
  const shown = value && !options.some((option) => option.value === value) ? "onTime" : value;
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="task-reminder"
        className="font-mono text-xs uppercase tracking-wider text-muted"
      >
        {t("tasks.reminder.label")}
      </label>
      <select
        id="task-reminder"
        value={shown ?? ""}
        onChange={(e) => onChange((e.target.value || null) as ReminderChoice | null)}
        className="h-11 sm:h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none"
      >
        <option value="">
          {t("tasks.reminder.usual", { choice: t(reminderLabel(usual, timed)) })}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.labelKey)}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted">{t("tasks.reminder.where")}</p>
    </div>
  );
}
