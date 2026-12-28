import { useTranslation } from "react-i18next";
import { setTheme, TONES, useTheme } from "./theme";

export function TonePicker() {
  const { t } = useTranslation();
  const current = useTheme();

  return (
    <div className="flex flex-col gap-3">
      {(["dark", "light"] as const).map((theme) => (
        <div key={theme} role="group" aria-label={t(`theme.${theme}`)}>
          <p className="mb-1.5 font-mono text-xs uppercase tracking-wider text-muted">
            {t(`theme.${theme}`)}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TONES[theme].map((tone) => {
              const selected = current.theme === theme && current.tone === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(theme, tone.id)}
                  style={{ backgroundColor: tone.bg, color: tone.fg }}
                  className={`h-11 cursor-pointer touch-manipulation rounded-[8px] border text-sm ${
                    selected ? "border-fg ring-1 ring-fg" : "border-line-strong"
                  }`}
                >
                  {t(`theme.tones.${tone.id}`)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
