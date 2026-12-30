import { AlertCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { formatNumber } from "../../shared/i18n/format";
import { getActiveLanguage, isSupportedLanguage, type AppLanguage } from "../../shared/i18n/index";
import { Button } from "../../shared/ui/Button";
import type { Project } from "../projects/api";
import { getStats } from "./api";
import { BarChart } from "./BarChart";
import {
  FOCUS_STEPS,
  formatBucket,
  formatDay,
  formatDuration,
  PERIODS,
  sumDays,
  TASK_STEPS,
  toBuckets,
  type DayActivity,
  type Period,
} from "./summary";

const PERIOD_LABELS = {
  7: "stats.periods.days7",
  30: "stats.periods.days30",
  84: "stats.periods.weeks12",
} as const;

interface StatsViewProps {
  projects: Project[];
  /** Changes when a focus or a task is completed, to load the numbers again. */
  refreshKey: string;
}

interface Loaded {
  period: Period;
  /** The chosen period preceded by one of the same length, used for the comparison. */
  days: DayActivity[];
}

export function StatsView({ projects, refreshKey }: StatsViewProps) {
  const { t, i18n } = useTranslation();
  const locale = isSupportedLanguage(i18n.language) ? i18n.language : getActiveLanguage();
  const [period, setPeriod] = useState<Period>(7);
  const [projectId, setProjectId] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const days = await getStats(period * 2, projectId);
      if (request === latestRequest.current) setLoaded({ period, days });
    } catch (err) {
      if (request === latestRequest.current) {
        // Old numbers under the new filters would be wrong.
        setLoaded(null);
        setError(translateApiError(err, t));
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [period, projectId, t]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <section
      aria-label={t("navigation.stats")}
      aria-busy={loading}
      className="thin-scrollbar flex flex-1 flex-col gap-4 pb-6 lg:min-h-0 lg:overflow-y-auto"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("stats.period")}
          className="flex w-full gap-1 rounded-[8px] border border-line bg-surface p-1 sm:w-auto"
        >
          {PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
              className={`h-9 flex-1 cursor-pointer touch-manipulation rounded-[6px] px-3 text-xs whitespace-nowrap transition-colors sm:h-7 ${
                period === value ? "bg-fg font-medium text-bg" : "text-muted hover:text-fg"
              }`}
            >
              {t(PERIOD_LABELS[value])}
            </button>
          ))}
        </div>
        <select
          aria-label={t("projects.selectLabel")}
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          className="h-10 w-full min-w-0 cursor-pointer rounded-[8px] border border-line bg-surface px-3 text-base text-fg focus:border-fg focus:outline-none sm:h-9 sm:w-auto sm:max-w-xs sm:text-sm"
        >
          <option value="">{t("stats.allProjects")}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name || t("projects.defaultName")}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-danger-line bg-surface px-4 py-3 text-sm text-danger"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {error}
          </span>
          <Button size="sm" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {loaded ? (
        <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
          <Report loaded={loaded} locale={locale} />
        </div>
      ) : loading ? (
        <p className="text-sm text-subtle">{t("common.loading")}</p>
      ) : null}
    </section>
  );
}

function Report({ loaded, locale }: { loaded: Loaded; locale: AppLanguage }) {
  const { t } = useTranslation();
  const { period, days } = loaded;
  const current = sumDays(days.slice(-period));
  const previous = sumDays(days.slice(0, -period));
  const weekly = period === 84;
  const buckets = toBuckets(days.slice(-period), weekly ? 7 : 1);
  const number = (value: number) => formatNumber(value, locale);

  function compare(now: number, before: number, format: (value: number) => string) {
    if (previous.activeDays === 0) return t("stats.noPrevious");
    if (now === before) return t("stats.same");
    const change = `${now > before ? "+" : "−"}${format(Math.abs(now - before))}`;
    return t("stats.versus", { change });
  }

  const tasks = (count: number) =>
    t("tasks.columns.count", { count, formattedCount: number(count) });
  const bars = (value: (bucket: (typeof buckets)[number]) => number) =>
    buckets.map((bucket) => ({
      key: bucket.from,
      label: formatDay(
        bucket.from,
        locale,
        period === 7 ? { weekday: "short" } : { day: "2-digit", month: "2-digit" },
      ),
      title: formatBucket(bucket, locale),
      value: value(bucket),
    }));
  const chart = { labelEvery: period === 7 ? 1 : weekly ? 3 : 7 };

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Tile
          label={t("stats.focusTime")}
          value={formatDuration(current.focusSeconds)}
          detail={t("stats.focusCount", {
            count: current.focusCount,
            formattedCount: number(current.focusCount),
          })}
          comparison={compare(current.focusSeconds, previous.focusSeconds, formatDuration)}
        />
        <Tile
          label={t("stats.tasksCompleted")}
          value={number(current.tasksCompleted)}
          comparison={compare(current.tasksCompleted, previous.tasksCompleted, number)}
        />
        <Tile
          label={t("stats.activeDays")}
          value={number(current.activeDays)}
          detail={t("stats.ofDays", { days: number(period) })}
          comparison={compare(current.activeDays, previous.activeDays, number)}
        />
      </dl>

      {current.activeDays === 0 ? (
        <div className="flex min-h-36 flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed border-line p-4 text-center text-sm">
          <p className="text-fg">{t("stats.emptyTitle")}</p>
          <p className="text-subtle">{t("stats.emptyHint")}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <BarChart
              {...chart}
              title={weekly ? t("stats.focusPerWeek") : t("stats.focusPerDay")}
              summary={formatDuration(current.focusSeconds)}
              bars={bars((bucket) => bucket.focusSeconds)}
              color="var(--color-doing)"
              steps={FOCUS_STEPS}
              format={formatDuration}
              formatTick={(value) => (value === 0 ? "0" : formatDuration(value))}
            />
            <BarChart
              {...chart}
              title={weekly ? t("stats.tasksPerWeek") : t("stats.tasksPerDay")}
              summary={tasks(current.tasksCompleted)}
              bars={bars((bucket) => bucket.tasksCompleted)}
              color="var(--color-done)"
              steps={TASK_STEPS}
              format={tasks}
              formatTick={number}
            />
          </div>

          <details className="rounded-[8px] border border-line bg-surface px-4 py-3 text-sm">
            <summary className="cursor-pointer text-muted hover:text-fg">
              {t("stats.showTable")}
            </summary>
            <table className="mt-3 w-full text-left tabular-nums">
              <thead className="text-xs text-subtle">
                <tr>
                  <th scope="col" className="py-1.5 font-normal">
                    {weekly ? t("stats.week") : t("stats.day")}
                  </th>
                  <th scope="col" className="py-1.5 text-right font-normal">
                    {t("stats.focusTime")}
                  </th>
                  <th scope="col" className="py-1.5 text-right font-normal">
                    {t("stats.tasksCompleted")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...buckets].reverse().map((bucket) => (
                  <tr key={bucket.from} className="border-t border-line">
                    <th scope="row" className="py-1.5 font-normal text-muted">
                      {formatBucket(bucket, locale)}
                    </th>
                    <td className="py-1.5 text-right">{formatDuration(bucket.focusSeconds)}</td>
                    <td className="py-1.5 text-right">{number(bucket.tasksCompleted)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
      <p className="text-xs text-subtle">{t("stats.howItCounts")}</p>
    </div>
  );
}

interface TileProps {
  label: string;
  value: string;
  detail?: string;
  comparison: string;
}

function Tile({ label, value, detail, comparison }: TileProps) {
  return (
    <div className="rounded-[8px] border border-line bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="text-3xl font-semibold text-fg">{value}</span>
        {detail ? <span className="ml-2 text-sm text-subtle">{detail}</span> : null}
        <span className="mt-1 block text-xs text-subtle">{comparison}</span>
      </dd>
    </div>
  );
}
