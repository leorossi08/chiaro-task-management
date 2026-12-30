import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { dayKey, monthWeeks, tasksByDay } from "@/features/calendar/month";
import { columnColors, nextColumn } from "@/features/projects/colors";
import { Dot, useProjectName } from "@/features/projects/ProjectSheets";
import { NewTaskButton } from "@/features/tasks/NewTaskButton";
import { TaskActionsSheet } from "@/features/tasks/TaskActionsSheet";
import { TaskCard } from "@/features/tasks/TaskCard";
import { useNow } from "@/features/tasks/useNow";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { useLanguage } from "@/i18n";
import { IconButton } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const MAX_DOTS = 3;

/** The due dates of every project. A day chosen above shows its tasks below. */
export default function CalendarScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const language = useLanguage();
  const now = useNow();
  const { tasks, projects, project } = useAccount();
  const nameOf = useProjectName();
  const actions = useTaskActions();
  const [selected, setSelected] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [actionsFor, setActionsFor] = useState<string | null>(null);

  const days = useMemo(() => tasksByDay(tasks), [tasks]);
  const due = days.get(dayKey(selected)) ?? [];
  const projectOf = (task: Task) => projects.find(({ id }) => id === task.project_id) ?? null;
  const colorOf = (task: Task) => columnColors(projectOf(task), colors)[task.status];
  const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(date);

  function choose(date: Date) {
    setSelected(date);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  const turn = (months: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + months, 1));

  const weeks = monthWeeks(month.getFullYear(), month.getMonth(), language);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View
        style={{
          minHeight: 64,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 16,
          paddingRight: 8,
          borderBottomWidth: 1,
          borderColor: colors.line,
        }}
      >
        <Text role="heading" size={18} font="semibold" style={{ flex: 1 }}>
          {write(month, { month: "long", year: "numeric" })}
        </Text>
        <Pressable
          role="button"
          onPress={() => choose(new Date())}
          style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 12 }}
        >
          <Text size={14} color="muted">
            {t("mobile.calendar.today")}
          </Text>
        </Pressable>
        <IconButton
          icon={ChevronLeft}
          label={t("mobile.calendar.previous")}
          onPress={() => turn(-1)}
        />
        <IconButton icon={ChevronRight} label={t("mobile.calendar.next")} onPress={() => turn(1)} />
      </View>
      <FlatList
        data={due}
        keyExtractor={(task) => task.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 96, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: "row" }}>
              {weeks[0]?.map((date) => (
                <Text
                  key={date.getDay()}
                  size={12}
                  font="mono"
                  color="subtle"
                  style={{ flex: 1, textAlign: "center" }}
                >
                  {write(date, { weekday: "short" }).replace(".", "").slice(0, 3)}
                </Text>
              ))}
            </View>
            {weeks.map((week) => (
              <View key={dayKey(week[0]!)} style={{ flexDirection: "row" }}>
                {week.map((date) => {
                  const list = days.get(dayKey(date)) ?? [];
                  return (
                    <DayCell
                      key={dayKey(date)}
                      number={date.getDate()}
                      label={t("mobile.calendar.day", {
                        day: write(date, { weekday: "long", day: "numeric", month: "long" }),
                        tasks: t("tasks.columns.count", {
                          count: list.length,
                          formattedCount: list.length,
                        }),
                      })}
                      dots={list.slice(0, MAX_DOTS).map(colorOf)}
                      today={dayKey(date) === dayKey(now)}
                      selected={dayKey(date) === dayKey(selected)}
                      outside={date.getMonth() !== month.getMonth()}
                      onPress={() => choose(date)}
                    />
                  );
                })}
              </View>
            ))}
            <Text font="medium" style={{ marginTop: 12 }}>
              {write(selected, { weekday: "long", day: "numeric", month: "long" })}
            </Text>
            {due.length === 0 ? (
              <Text size={14} color="muted">
                {t("mobile.calendar.empty")}
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const next = nextColumn(item.status);
          return (
            <TaskCard
              task={item}
              now={now}
              color={colorOf(item)}
              projectName={projects.length > 1 ? nameOf(projectOf(item)) : undefined}
              nextLabel={t(next.titleKey)}
              onOpen={() => router.push({ pathname: "/task", params: { id: item.id } })}
              onNext={() => actions.move(item, next.status)}
              onActions={() => setActionsFor(item.id)}
            />
          );
        }}
      />
      <NewTaskButton
        disabled={!project}
        onPress={() => router.push({ pathname: "/task", params: { due: dayKey(selected) } })}
      />
      <TaskActionsSheet
        taskId={actionsFor}
        reorderable={false}
        onClose={() => setActionsFor(null)}
      />
    </View>
  );
}

interface DayCellProps {
  number: number;
  label: string;
  dots: string[];
  today: boolean;
  selected: boolean;
  /** A day of the month before or after. */
  outside: boolean;
  onPress: () => void;
}

function DayCell({ number, label, dots, today, selected, outside, onPress }: DayCellProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-pressed={selected}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 48,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: selected ? colors.fg : "transparent",
        backgroundColor: pressed ? colors.hover : "transparent",
      })}
    >
      <View
        style={{
          minWidth: 26,
          alignItems: "center",
          borderRadius: 13,
          backgroundColor: today ? colors.fg : "transparent",
        }}
      >
        <Text size={15} font="medium" color={today ? "bg" : outside ? "faint" : "fg"}>
          {number}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 3, height: 5 }}>
        {dots.map((color, index) => (
          <Dot key={index} color={color} size={5} />
        ))}
      </View>
    </Pressable>
  );
}
