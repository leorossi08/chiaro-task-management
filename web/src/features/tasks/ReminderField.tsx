import { useTranslation } from "react-i18next";
import { ReminderOptions } from "../../shared/ui/ReminderOptions";

interface ReminderFieldProps {
  /** Null follows the usual ones of the account. */
  value: number[] | null;
  usual: number[];
  /** Whether the due date has an hour. */
  timed: boolean;
  onChange: (value: number[] | null) => void;
}

export function ReminderField({ value, usual, timed, onChange }: ReminderFieldProps) {
  const { t } = useTranslation();
  const label = t("tasks.reminder.title");
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">{label}</span>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-xs text-muted underline hover:text-fg cursor-pointer"
          >
            {t("tasks.reminder.backToUsual")}
          </button>
        ) : (
          <span className="text-xs text-subtle">{t("tasks.reminder.usual")}</span>
        )}
      </div>
      <ReminderOptions label={label} value={value ?? usual} timed={timed} onChange={onChange} />
      <p className="text-xs text-muted">{t("tasks.reminder.where")}</p>
    </div>
  );
}
