import { useTranslation } from "react-i18next";
import { getActiveLanguage } from "../../shared/i18n/index";
import {
  REPEAT_KINDS,
  weekdayName,
  type RepeatChoice,
  type RepeatKind,
} from "../../shared/lib/repeat";

interface RepeatFieldProps {
  value: RepeatChoice;
  due: Date;
  onChange: (value: RepeatChoice) => void;
}

export function RepeatField({ value, due, onChange }: RepeatFieldProps) {
  const { t } = useTranslation();
  const language = getActiveLanguage();
  const chosen = value.weekdays.length > 0 ? value.weekdays : [due.getDay()];

  function toggle(day: number) {
    const weekdays = chosen.includes(day) ? chosen.filter((d) => d !== day) : [...chosen, day];
    if (weekdays.length > 0) onChange({ ...value, weekdays });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="task-repeat"
        className="font-mono text-xs uppercase tracking-wider text-muted"
      >
        {t("tasks.repeat.label")}
      </label>
      <select
        id="task-repeat"
        value={value.kind ?? ""}
        onChange={(e) => onChange({ ...value, kind: (e.target.value || null) as RepeatKind | null })}
        className="h-11 sm:h-9 w-full rounded-[8px] border border-line bg-surface px-3 text-base sm:text-sm text-fg focus:border-fg focus:outline-none"
      >
        <option value="">{t("tasks.repeat.none")}</option>
        {REPEAT_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {t(`tasks.repeat.${kind}`)}
          </option>
        ))}
      </select>
      {value.kind === "weekly" ? (
        <div role="group" aria-label={t("tasks.repeat.weekdays")} className="grid grid-cols-7 gap-1">
          {[0, 1, 2, 3, 4, 5, 6].map((day) => {
            const selected = chosen.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                aria-label={weekdayName(day, language, "long")}
                onClick={() => toggle(day)}
                className={`h-11 sm:h-9 rounded-[6px] border font-mono text-xs cursor-pointer touch-manipulation ${
                  selected ? "border-fg bg-fg text-bg" : "border-line text-muted hover:text-fg"
                }`}
              >
                {weekdayName(day, language)}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
