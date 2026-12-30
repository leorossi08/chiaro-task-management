import {
  FOCUS_STEPS,
  formatBucket,
  formatDay,
  formatDuration,
  PERIODS,
  sumDays,
  TASK_STEPS,
  toBuckets,
  type Bucket,
  type DayActivity,
  type Period,
} from "@web/features/stats/summary";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAccount } from "@/features/account/AccountProvider";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { BarChart } from "@/features/stats/BarChart";
import { useStats } from "@/features/stats/useStats";
import { useLanguage } from "@/i18n";
import { useMoment } from "@/i18n/useMoment";
import { Button } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const PERIOD_LABELS = {
  7: "stats.periods.days7",
  30: "stats.periods.days30",
  84: "stats.periods.weeks12",
} as const;

export default function StatsScreen() {
  const { t } = useTranslation();
  const { projects } = useAccount();
  const nameOf = useProjectName();
  const moment = useMoment();
  const [period, setPeriod] = useState<Period>(7);
  const [chosen, setProjectId] = useState("");
  // The chosen project may have been deleted meanwhile.
  const projectId = projects.some(({ id }) => id === chosen) ? chosen : "";
  const { report, loading, error, retry } = useStats(period, projectId);

  return (
    <Screen title={t("navigation.stats")}>
      <Choice
        label={t("stats.period")}
        value={String(period)}
        options={PERIODS.map((value) => ({ value: String(value), label: t(PERIOD_LABELS[value]) }))}
        onChange={(value) => setPeriod(PERIODS.find((entry) => String(entry) === value) ?? 7)}
      />
      {projects.length > 1 ? (
        <Choice
          wrap
          label={t("projects.selectLabel")}
          value={projectId}
          options={[
            { value: "", label: t("stats.allProjects") },
            ...projects.map((project) => ({ value: project.id, label: nameOf(project) })),
          ]}
          onChange={setProjectId}
        />
      ) : null}
      {error ? (
        <View style={{ gap: 8 }}>
          {report ? (
            <Text size={14} color="muted">
              {t("mobile.stats.old", { when: moment(report.at) })}
            </Text>
          ) : (
            <ErrorText>{error}</ErrorText>
          )}
          <Button label={t("common.retry")} loading={loading} onPress={retry} />
        </View>
      ) : null}
      {report ? <Report days={report.days} period={period} /> : null}
      {!report && loading && !error ? <Text color="muted">{t("common.loading")}</Text> : null}
    </Screen>
  );
}

function Report({ days, period }: { days: DayActivity[]; period: Period }) {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const [table, setTable] = useState(false);
  const current = sumDays(days.slice(-period));
  const previous = sumDays(days.slice(0, -period));
  const weekly = period === 84;
  const buckets = toBuckets(days.slice(-period), weekly ? 7 : 1);
  const number = (value: number) => new Intl.NumberFormat(language).format(value);

  function compare(now: number, before: number, format: (value: number) => string) {
    if (previous.activeDays === 0) return t("stats.noPrevious");
    if (now === before) return t("stats.same");
    const change = `${now > before ? "+" : "−"}${format(Math.abs(now - before))}`;
    return t("stats.versus", { change });
  }

  const tasks = (count: number) =>
    t("tasks.columns.count", { count, formattedCount: number(count) });
  const bars = (value: (bucket: Bucket) => number) =>
    buckets.map((bucket) => ({
      key: bucket.from,
      label: formatDay(
        bucket.from,
        language,
        period === 7 ? { weekday: "short" } : { day: "2-digit", month: "2-digit" },
      ),
      title: formatBucket(bucket, language),
      value: value(bucket),
    }));
  const labelEvery = period === 7 ? 1 : weekly ? 3 : 7;

  return (
    <>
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
      {current.activeDays === 0 ? (
        <View style={{ padding: 24, gap: 4 }}>
          <Text size={14} style={{ textAlign: "center" }}>
            {t("stats.emptyTitle")}
          </Text>
          <Text size={14} color="muted" style={{ textAlign: "center" }}>
            {t("stats.emptyHint")}
          </Text>
        </View>
      ) : (
        <>
          <BarChart
            title={t(weekly ? "stats.focusPerWeek" : "stats.focusPerDay")}
            summary={formatDuration(current.focusSeconds)}
            bars={bars((bucket) => bucket.focusSeconds)}
            color={colors.doing}
            steps={FOCUS_STEPS}
            labelEvery={labelEvery}
            format={formatDuration}
            formatTick={(value) => (value === 0 ? "0" : formatDuration(value))}
          />
          <BarChart
            title={t(weekly ? "stats.tasksPerWeek" : "stats.tasksPerDay")}
            summary={tasks(current.tasksCompleted)}
            bars={bars((bucket) => bucket.tasksCompleted)}
            color={colors.done}
            steps={TASK_STEPS}
            labelEvery={labelEvery}
            format={tasks}
            formatTick={number}
          />
          <Button
            label={t("stats.showTable")}
            aria-expanded={table}
            onPress={() => setTable(!table)}
          />
          {table ? (
            <View>
              <Line
                cells={[
                  t(weekly ? "stats.week" : "stats.day"),
                  t("stats.focusTime"),
                  t("stats.tasksCompleted"),
                ]}
                heading
              />
              {[...buckets].reverse().map((bucket) => (
                <Line
                  key={bucket.from}
                  cells={[
                    formatBucket(bucket, language),
                    formatDuration(bucket.focusSeconds),
                    number(bucket.tasksCompleted),
                  ]}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
      <Text size={13} color="subtle">
        {t("stats.howItCounts")}
      </Text>
    </>
  );
}

function Line({ cells, heading }: { cells: [string, string, string]; heading?: boolean }) {
  const colors = useColors();
  return (
    <View
      accessible
      style={{
        flexDirection: "row",
        gap: 8,
        paddingVertical: 10,
        borderTopWidth: heading ? 0 : 1,
        borderColor: colors.line,
      }}
    >
      {cells.map((cell, index) => (
        <Text
          key={index}
          size={heading ? 12 : 14}
          color={heading ? "subtle" : "fg"}
          style={{ flex: index === 0 ? 1.4 : 1, textAlign: index === 0 ? "left" : "right" }}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}

interface TileProps {
  label: string;
  value: string;
  detail?: string;
  comparison: string;
}

function Tile({ label, value, detail, comparison }: TileProps) {
  const colors = useColors();
  return (
    <View
      accessible
      style={{
        padding: 16,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Text size={14} color="muted">
        {label}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: 8 }}>
        <Text size={28} font="semibold">
          {value}
        </Text>
        {detail ? (
          <Text size={14} color="subtle">
            {detail}
          </Text>
        ) : null}
      </View>
      <Text size={12} color="subtle">
        {comparison}
      </Text>
    </View>
  );
}
