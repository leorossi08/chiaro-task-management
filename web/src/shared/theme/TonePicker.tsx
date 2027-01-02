import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { setTheme, TONES, useTheme } from "./theme";

/** Dark or light, and then only the tones of the one in use. */
export function TonePicker() {
  const { t } = useTranslation();
  const current = useTheme();

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={t("theme.title")}
        className="grid grid-cols-2 gap-1 rounded-[8px] border border-line bg-surface p-1"
      >
        {(["dark", "light"] as const).map((theme) => (
          <button
            key={theme}
            type="button"
            aria-pressed={current.theme === theme}
            onClick={() => setTheme(theme)}
            className={`h-10 cursor-pointer touch-manipulation rounded-[6px] text-sm font-medium transition-colors sm:h-8 ${
              current.theme === theme ? "bg-fg text-bg" : "text-muted hover:text-fg"
            }`}
          >
            {t(`theme.${theme}`)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t(`theme.${current.theme}`)} className="grid grid-cols-3 gap-2">
        {TONES[current.theme].map((tone) => {
          const selected = current.tone === tone.id;
          return (
            <button
              key={tone.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setTheme(current.theme, tone.id)}
              style={{ backgroundColor: tone.bg, color: tone.fg }}
              className={`inline-flex h-11 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-[8px] border text-sm ${
                selected ? "border-fg ring-1 ring-fg" : "border-line-strong"
              }`}
            >
              {selected ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
              {t(`theme.tones.${tone.id}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
