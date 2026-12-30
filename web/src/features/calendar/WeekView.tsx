import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { Button } from "../../shared/ui/Button";
import { dayKey, tasksByDay, weekOf } from "./dates";
import { DueCard, type DueViewProps } from "./DueCard";
import { useNow } from "./useNow";

interface WeekViewProps extends DueViewProps {
  /** A day of the week on screen, as in 2026-12-28. */
  day: string;
  onTurn: (day: string) => void;
}

/** The seven days of a week, each one with what is due on it. */
export function WeekView({ day, onTurn, ...props }: WeekViewProps) {
  const { t } = useTranslation();
  const language = getActiveLanguage();
  const now = useNow();
  const { calendar } = props;
  const chosen = new Date(`${day}T00:00`);
  const week = weekOf(chosen, language);
  const days = useMemo(() => tasksByDay(calendar.tasks ?? []), [calendar.tasks]);
  const count = week.reduce((total, date) => total + (days.get(dayKey(date))?.length ?? 0), 0);
  const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(date);
  const short = (date: Date) => write(date, { day: "numeric", month: "short" });
  const turn = (weeks: number) =>
    onTurn(
      dayKey(new Date(chosen.getFullYear(), chosen.getMonth(), chosen.getDate() + weeks * 7)),
    );

  return (
    <section
      aria-label={t("calendar.week")}
      className="thin-scrollbar flex flex-1 flex-col gap-4 pb-6 lg:min-h-0 lg:overflow-y-auto"
    >
      <header className="flex items-center gap-2">
        <div className="mr-auto">
          <h2 className="text-lg font-semibold">
            {short(week[0]!)} – {short(week[6]!)}
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            {t("tasks.columns.count", { count, formattedCount: formatNumber(count, language) })}
          </p>
        </div>
        <Button size="sm" aria-label={t("calendar.previousWeek")} onClick={() => turn(-1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button size="sm" aria-label={t("calendar.nextWeek")} onClick={() => turn(1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </header>
      {week.map((date) => {
        const key = dayKey(date);
        const title = write(date, { weekday: "long", day: "numeric", month: "short" });
        return (
          <section key={key} aria-label={title} className="flex w-full max-w-2xl flex-col gap-3">
            <h3
              className={`border-t border-line pt-3 text-sm first-letter:uppercase ${
                key === dayKey(now) ? "font-semibold text-fg" : "text-muted"
              }`}
            >
              {title}
            </h3>
            {days.get(key)?.map((task) => (
              <DueCard
                key={task.id}
                {...props}
                task={task}
                onFinish={
                  task.status === "done"
                    ? undefined
                    : () => void props.calendar.moveTo(task, "done")
                }
              />
            ))}
          </section>
        );
      })}
    </section>
  );
}
