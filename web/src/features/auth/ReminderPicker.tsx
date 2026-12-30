import { useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { reminderOptions, type ReminderChoice } from "../../shared/lib/reminder";
import { useAuth } from "./AuthContext";

/** The usual reminder of the account, for the tasks without one of their own. */
export function ReminderPicker() {
  const { t } = useTranslation();
  const { user, setReminder } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  async function choose(choice: ReminderChoice) {
    setError(null);
    setSaving(true);
    try {
      await setReminder(choice);
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <select
        aria-label={t("tasks.reminder.title")}
        value={user.reminder}
        disabled={saving}
        onChange={(e) => void choose(e.target.value as ReminderChoice)}
        className="h-11 sm:h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none"
      >
        {reminderOptions(true).map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.labelKey)}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted">{t("tasks.reminder.explain")}</p>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
