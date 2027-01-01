import { useTranslation } from "react-i18next";
import { setTimeFormat, TIME_FORMATS, useTimeFormat, type TimeFormat } from "./timeFormat";

const LABELS: Record<TimeFormat, { title: string; example: string }> = {
  "24h": { title: "24h", example: "16:00" },
  "12h": { title: "AM/PM", example: "04:00 PM" },
};

export function TimeFormatPicker() {
  const { t } = useTranslation();
  const current = useTimeFormat();

  return (
    <div
      role="group"
      aria-label={t("timePicker.format")}
      className="grid grid-cols-2 gap-1 rounded-[8px] border border-line bg-surface p-1"
    >
      {TIME_FORMATS.map((format) => {
        const selected = current === format;
        const { title, example } = LABELS[format];
        return (
          <button
            key={format}
            type="button"
            aria-pressed={selected}
            onClick={() => setTimeFormat(format)}
            className={`flex h-10 items-center justify-center gap-2 rounded-[6px] text-sm transition-colors cursor-pointer touch-manipulation ${
              selected ? "bg-fg font-medium text-bg" : "text-muted hover:text-fg"
            }`}
          >
            <span>{title}</span>
            <span className={`font-mono text-xs ${selected ? "opacity-75" : "text-subtle"}`}>
              {example}
            </span>
          </button>
        );
      })}
    </div>
  );
}
