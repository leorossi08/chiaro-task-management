import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { Task } from "@/data/types";
import { useAccount } from "@/features/account/AccountProvider";
import { columnColors } from "@/features/projects/colors";
import { Dot } from "@/features/projects/ProjectSheets";
import { useNow } from "@/features/tasks/useNow";
import { useTaskActions } from "@/features/tasks/useTaskActions";
import { useLanguage } from "@/i18n";
import { IconButton } from "@/ui/Button";
import { contains, DragSpot, type BoxOf, type Point } from "@/ui/DragArea";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { DueTasks } from "./DueTasks";
import { dateOf, dayKey, monthWeeks, tasksByDay } from "./month";

const MAX_DOTS = 3;
/** How long a dragged card waits at the side of the month before it turns, and turns again. */
const TURN_MS = 700;
const SIDE = 10;

/** -1 or 1 while a dragged card asks for another month: at a side of the grid or on an arrow. */
function turnAt(finger: Point, boxOf: BoxOf): number {
  if (contains(boxOf("previous"), finger)) return -1;
  if (contains(boxOf("next"), finger)) return 1;
  const grid = boxOf("grid");
  if (!grid || finger.y < grid.y || finger.y >= grid.y + grid.height) return 0;
  if (finger.x < grid.x + SIDE) return -1;
  return finger.x > grid.x + grid.width - SIDE ? 1 : 0;
}

/** The due dates of every project. A day chosen above shows its tasks below. */
export function MonthView() {
  const { t } = useTranslation();
  const colors = useColors();
  const language = useLanguage();
  const now = useNow();
  const { tasks, projects } = useAccount();
  const [selected, setSelected] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));

  const actions = useTaskActions();
  /** The day under a dragged card. */
  const [over, setOver] = useState<string | null>(null);
  const turning = useRef({ by: 0, since: 0 });

  const days = useMemo(() => tasksByDay(tasks), [tasks]);
  const due = days.get(dayKey(selected)) ?? [];
  const colorOf = (task: Task) =>
    columnColors(projects.find(({ id }) => id === task.project_id) ?? null, colors)[task.status];
  const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(date);

  function choose(date: Date) {
    setSelected(date);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  const turn = (months: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + months, 1));

  const weeks = monthWeeks(month.getFullYear(), month.getMonth(), language);

  function dragOver(_id: string, finger: Point, boxOf: BoxOf) {
    const by = turnAt(finger, boxOf);
    if (by !== turning.current.by) turning.current = { by, since: Date.now() };
    else if (by !== 0 && Date.now() - turning.current.since > TURN_MS) {
      turning.current.since = Date.now();
      turn(by);
    }
    const key =
      weeks
        .flat()
        .map(dayKey)
        .find((day) => contains(boxOf(day), finger)) ?? null;
    setOver(key);
    return key;
  }
  function drop(id: string, key: string | null) {
    setOver(null);
    turning.current = { by: 0, since: 0 };
    const task = tasks.find((item) => item.id === id);
    if (!task?.due_at || !key || dayKey(new Date(task.due_at)) === key) return;
    actions.reschedule(task, dateOf(key));
  }

  return (
    <DueTasks
      drag={{
        onFrame: dragOver,
        onEnd: drop,
        label: (id) => ({
          title: tasks.find((task) => task.id === id)?.title ?? "",
          place: over
            ? write(dateOf(over), { weekday: "short", day: "numeric", month: "short" })
            : t("mobile.calendar.drop"),
        }),
      }}
      now={now}
      day={selected}
      sections={[{ data: due }]}
      header={
        <View style={{ gap: 4 }}>
          <View
            style={{ flexDirection: "row", alignItems: "center", marginTop: -8, marginRight: -8 }}
          >
            <Text role="heading" size={18} font="semibold" style={{ flex: 1 }}>
              {write(month, { month: "long", year: "numeric" })}
            </Text>
            <DragSpot name="previous">
              <IconButton
                icon={ChevronLeft}
                label={t("mobile.calendar.previous")}
                onPress={() => turn(-1)}
              />
            </DragSpot>
            <DragSpot name="next">
              <IconButton
                icon={ChevronRight}
                label={t("mobile.calendar.next")}
                onPress={() => turn(1)}
              />
            </DragSpot>
          </View>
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
          <DragSpot name="grid" style={{ gap: 4 }}>
            {weeks.map((week) => (
              <View key={dayKey(week[0]!)} style={{ flexDirection: "row" }}>
                {week.map((date) => {
                  const list = days.get(dayKey(date)) ?? [];
                  return (
                    <DragSpot key={dayKey(date)} name={dayKey(date)} style={{ flex: 1 }}>
                      <DayCell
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
                        over={dayKey(date) === over}
                        onPress={() => choose(date)}
                      />
                    </DragSpot>
                  );
                })}
              </View>
            ))}
          </DragSpot>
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
    />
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
  /** A dragged card is above it. */
  over: boolean;
  onPress: () => void;
}

function DayCell({ number, label, dots, today, selected, outside, over, onPress }: DayCellProps) {
  const colors = useColors();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-pressed={selected}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 48,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: selected || over ? colors.fg : "transparent",
        backgroundColor: over ? colors.lineStrong : pressed ? colors.hover : "transparent",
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
