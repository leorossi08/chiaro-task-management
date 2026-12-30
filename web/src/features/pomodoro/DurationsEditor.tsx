import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MAX_MINUTES, type Minutes, type Phase } from "./timer";

const PHASES: Phase[] = ["focus", "shortBreak", "longBreak"];

const STEP =
  "inline-flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border border-line text-muted hover:text-fg disabled:cursor-default disabled:opacity-40 sm:h-7 sm:w-7";

interface DurationsEditorProps {
  minutes: Minutes;
  started: boolean;
  onChange: (phase: Phase, value: number) => void;
}

/** How many minutes each stage lasts. */
export function DurationsEditor({ minutes, started, onChange }: DurationsEditorProps) {
  const { t } = useTranslation();
  // What is being typed, which may be empty or out of range for a moment.
  const [typing, setTyping] = useState<{ phase: Phase; text: string } | null>(null);

  return (
    <div className="flex w-full flex-col gap-2">
      {PHASES.map((phase) => {
        const name = t(`pomodoro.phases.${phase}`);
        const value = minutes[phase];
        return (
          <div key={phase} className="flex items-center gap-1">
            <label htmlFor={`minutes-${phase}`} className="flex-1 text-sm text-muted sm:text-xs">
              {name}
            </label>
            <button
              type="button"
              className={STEP}
              disabled={value <= 1}
              onClick={() => onChange(phase, value - 1)}
              aria-label={t("pomodoro.less", { phase: name })}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              id={`minutes-${phase}`}
              inputMode="numeric"
              value={typing?.phase === phase ? typing.text : value}
              onFocus={(event) => event.target.select()}
              onChange={(event) => {
                const text = event.target.value.replace(/\D/g, "").slice(0, 3);
                setTyping({ phase, text });
                if (Number(text) >= 1) onChange(phase, Number(text));
              }}
              onBlur={() => setTyping(null)}
              className="h-9 w-12 rounded-[8px] border border-line bg-surface text-center font-mono text-base text-fg focus:border-fg focus:outline-none sm:h-7 sm:w-10 sm:text-sm"
            />
            <button
              type="button"
              className={STEP}
              disabled={value >= MAX_MINUTES[phase]}
              onClick={() => onChange(phase, value + 1)}
              aria-label={t("pomodoro.more", { phase: name })}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
      {started ? (
        <p className="text-center text-xs text-subtle">{t("pomodoro.nextStage")}</p>
      ) : null}
    </div>
  );
}
