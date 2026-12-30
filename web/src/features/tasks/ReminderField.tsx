import { useTranslation } from "react-i18next";
import { ReminderOptions } from "../../shared/ui/ReminderOptions";

interface ReminderFieldProps {
  /** Null follows the usual ones of the account. */
  value: number[] | null;
  usual: number[];
  due: Date;
  /** Whether the due date has an hour. */
  timed: boolean;
  onChange: (value: number[] | null) => void;
  /** Gives the due date an hour, as in 14:30. */
  onHour: (hour: string) => void;
}

export function ReminderField(props: ReminderFieldProps) {
  const { value, usual, due, timed, onChange, onHour } = props;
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
      <ReminderOptions
        label={label}
        value={value ?? usual}
        due={due}
        timed={timed}
        onChange={onChange}
        onHour={onHour}
      />
      <p className="text-xs text-muted">{t("tasks.reminder.where")}</p>
    </div>
  );
}
