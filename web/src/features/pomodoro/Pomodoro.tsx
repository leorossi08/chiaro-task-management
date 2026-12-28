import { Pause, Play, RotateCcw, SkipForward, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/ui/Button";
import { DURATIONS, formatTime } from "./timer";
import { TomatoIcon } from "./TomatoIcon";
import { usePomodoro } from "./usePomodoro";

interface PomodoroProps {
  userId: string;
  projectId: string | null;
  onFocusSaved: () => void;
}

export function Pomodoro(props: PomodoroProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { phase, running, left, focusDone, toggle, reset, skip } = usePomodoro(props);
  const started = running || left < DURATIONS[phase];

  return (
    // On mobile it sits above the quick-create button.
    <div
      className="fixed right-4 bottom-[max(7.25rem,calc(env(safe-area-inset-bottom)+6.5rem))] z-40 flex flex-col items-end gap-2 sm:bottom-14 sm:right-5"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      {open ? (
        <section
          aria-label={t("pomodoro.title")}
          className="w-56 rounded-[10px] border border-line bg-surface p-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-muted">
              {t(`pomodoro.phases.${phase}`)}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("pomodoro.close")}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-muted hover:text-fg"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p role="timer" className="py-2 text-center font-mono text-4xl text-fg">
            {formatTime(left)}
          </p>
          <div className="flex gap-2">
            <Button variant="primary" size="sm" className="flex-1" onClick={toggle}>
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? t("pomodoro.pause") : t("pomodoro.start")}
            </Button>
            <Button size="sm" onClick={reset} aria-label={t("pomodoro.reset")}>
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" onClick={skip} aria-label={t("pomodoro.skip")}>
              <SkipForward className="h-3.5 w-3.5" />
            </Button>
          </div>
          <p className="mt-2 text-center font-mono text-xs text-subtle">
            {t("pomodoro.completed", { done: focusDone })}
          </p>
        </section>
      ) : null}

      <div className="flex items-center gap-2">
        {!open && started ? (
          <span className="rounded-full border border-line bg-surface px-2 py-1 font-mono text-xs text-fg">
            {formatTime(left)}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={t("pomodoro.open")}
          aria-expanded={open}
          className={`inline-flex h-12 w-12 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-line bg-surface hover:border-danger-strong ${
            open ? "" : "motion-safe:animate-float hover:[animation-play-state:paused]"
          }`}
        >
          <TomatoIcon className="h-7 w-7" />
        </button>
      </div>
    </div>
  );
}
