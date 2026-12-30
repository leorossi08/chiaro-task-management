import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAccount } from "@/features/account/AccountProvider";
import { useNow } from "@/features/tasks/useNow";
import { useLanguage } from "@/i18n";
import { IconButton } from "@/ui/Button";
import { Text } from "@/ui/Text";
import { DueTasks } from "./DueTasks";
import { dayKey, tasksByDay, weekOf } from "./month";

/** The seven days of a week, each one with what is due on it. */
export function WeekView() {
  const { t } = useTranslation();
  const language = useLanguage();
  const now = useNow();
  const { tasks } = useAccount();
  /** How many weeks away from this one. */
  const [away, setAway] = useState(0);
  const days = useMemo(() => tasksByDay(tasks), [tasks]);
  const week = weekOf(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + away * 7),
    language,
  );
  const write = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, options).format(date);
  const short = (date: Date) => write(date, { day: "numeric", month: "short" });
  const count = week.reduce((total, date) => total + (days.get(dayKey(date))?.length ?? 0), 0);

  return (
    <DueTasks
      finish
      keepEmpty
      now={now}
      day={away === 0 ? now : week[0]!}
      sections={week.map((date) => ({
        title: write(date, { weekday: "long", day: "numeric", month: "short" }),
        current: dayKey(date) === dayKey(now),
        data: days.get(dayKey(date)) ?? [],
      }))}
      header={
        <View
          style={{ flexDirection: "row", alignItems: "center", marginTop: -8, marginRight: -8 }}
        >
          <View style={{ flex: 1, gap: 4 }}>
            <Text role="heading" size={18} font="semibold">
              {`${short(week[0]!)} – ${short(week[6]!)}`}
            </Text>
            <Text size={14} color="muted">
              {t("tasks.columns.count", { count, formattedCount: count })}
            </Text>
          </View>
          <IconButton
            icon={ChevronLeft}
            label={t("mobile.calendar.previousWeek")}
            onPress={() => setAway(away - 1)}
          />
          <IconButton
            icon={ChevronRight}
            label={t("mobile.calendar.nextWeek")}
            onPress={() => setAway(away + 1)}
          />
        </View>
      }
    />
  );
}
