import { useTranslation } from "react-i18next";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage } from "../../shared/i18n/index";
import { tasksForToday } from "./dates";
import { DueCard, type DueViewProps } from "./DueCard";
import { useNow } from "./useNow";

/** What is late and what is for today, in every project. */
export function TodayView(props: DueViewProps) {
  const { t } = useTranslation();
  const language = getActiveLanguage();
  const now = useNow();
  const { overdue, today } = tasksForToday(props.calendar.tasks ?? [], now);
  const count = overdue.length + today.length;
  const sections = [
    { title: t("navigation.overdue"), tasks: overdue },
    { title: t("navigation.today"), tasks: today },
  ].filter(({ tasks }) => tasks.length > 0);

  return (
    <section
      aria-label={t("navigation.today")}
      className="thin-scrollbar flex flex-1 flex-col gap-5 pb-6 lg:min-h-0 lg:overflow-y-auto"
    >
      <header>
        <h2 className="text-lg font-semibold first-letter:uppercase">
          {new Intl.DateTimeFormat(language, {
            weekday: "long",
            day: "numeric",
            month: "long",
          }).format(now)}
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          {count > 0
            ? t("tasks.columns.count", { count, formattedCount: formatNumber(count, language) })
            : t("calendar.free")}
        </p>
      </header>
      {sections.map(({ title, tasks }) => (
        <section key={title} aria-label={title} className="flex w-full max-w-2xl flex-col gap-3">
          <h3 className="font-mono text-xs uppercase tracking-wider text-muted">{title}</h3>
          {tasks.map((task) => (
            <DueCard
              key={task.id}
              {...props}
              task={task}
              onFinish={() => void props.calendar.moveTo(task, "done")}
            />
          ))}
        </section>
      ))}
    </section>
  );
}
