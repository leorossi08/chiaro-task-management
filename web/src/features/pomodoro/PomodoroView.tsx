import { Pause, Play, RotateCcw, Settings2, SkipForward } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../shared/ui/Button";
import { DurationsEditor } from "./DurationsEditor";
import { formatTime, type Minutes, type Phase } from "./timer";
import { TomatoIcon } from "./TomatoIcon";

interface PomodoroViewProps {
  phase: Phase;
  running: boolean;
  left: number;
  focusDone: number;
  total: number;
  started: boolean;
  minutes: Minutes;
  onMinutes: (phase: Phase, value: number) => void;
  projectName?: string;
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
}

/** Full-screen Pomodoro view for mobile web, matching the Chiaro mobile app. */
export function PomodoroView({
  phase,
  running,
  left,
  focusDone,
  total,
  started,
  minutes,
  onMinutes,
  projectName,
  onToggle,
  onReset,
  onSkip,
}: PomodoroViewProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const progress = Math.min(100, Math.max(0, 100 * (1 - left / total)));

  return (
    <section
      aria-label={t("pomodoro.title")}
      className="flex flex-1 flex-col items-center justify-center gap-6 py-6"
    >
      <div className="flex w-full max-w-[280px] flex-col items-center gap-3">
        <TomatoIcon className="h-16 w-16" />
        <span className="font-mono text-xs uppercase tracking-widest text-muted">
          {t(`pomodoro.phases.${phase}`)}
        </span>
        <p role="timer" className="font-mono text-6xl tracking-tight tabular-nums text-fg">
          {formatTime(left)}
        </p>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full bg-fg transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex w-full max-w-sm items-center gap-2">
        <Button
          variant="secondary"
          onClick={onReset}
          aria-label={t("pomodoro.reset")}
          className="h-12 w-12 shrink-0 !px-0"
        >
          <RotateCcw className="h-5 w-5" />
        </Button>

        <Button
          variant="primary"
          onClick={onToggle}
          className="h-12 flex-1 text-base"
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {running ? t("pomodoro.pause") : t("pomodoro.start")}
        </Button>

        <Button
          variant="secondary"
          onClick={onSkip}
          aria-label={t("pomodoro.skip")}
          className="h-12 w-12 shrink-0 !px-0"
        >
          <SkipForward className="h-5 w-5" />
        </Button>
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <p className="font-mono text-xs text-muted">
          {t("pomodoro.completed", { done: focusDone })}
        </p>
        {phase === "focus" && projectName ? (
          <p className="text-sm text-muted">
            {t("pomodoro.project", { name: projectName })}
          </p>
        ) : null}
      </div>

      <div className="flex w-full max-w-sm flex-col items-center gap-3">
        <Button variant="ghost" onClick={() => setEditing((value) => !value)} aria-expanded={editing}>
          <Settings2 className="h-4 w-4" />
          {t("pomodoro.durations")}
        </Button>
        {editing ? (
          <DurationsEditor minutes={minutes} started={started} onChange={onMinutes} />
        ) : null}
      </div>
    </section>
  );
}
