import { useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { ReminderOptions } from "../../shared/ui/ReminderOptions";
import { useAuth } from "./AuthContext";

/** The usual reminders of the account, for the tasks without a choice of their own. */
export function ReminderPicker() {
  const { t } = useTranslation();
  const { user, setReminders } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  async function choose(reminders: number[]) {
    setError(null);
    setSaving(true);
    try {
      await setReminders(reminders);
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <ReminderOptions
        timed
        due={null}
        label={t("tasks.reminder.title")}
        value={user.reminders}
        disabled={saving}
        onChange={(reminders) => void choose(reminders)}
      />
      <p className="text-xs text-muted">{t("tasks.reminder.explain")}</p>
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
