import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAccount } from "@/features/account/AccountProvider";
import { useNow } from "@/features/tasks/useNow";
import { useLanguage } from "@/i18n";
import { Text } from "@/ui/Text";
import { DueTasks } from "./DueTasks";
import { tasksForToday } from "./today";

/** What is late and what is for today, in every project. */
export function TodayView() {
  const { t } = useTranslation();
  const language = useLanguage();
  const now = useNow();
  const { overdue, today } = tasksForToday(useAccount().tasks, now);
  const date = new Intl.DateTimeFormat(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  const count = overdue.length + today.length;
  return (
    <DueTasks
      finish
      now={now}
      day={now}
      sections={[
        { title: t("mobile.calendar.overdue"), data: overdue },
        { title: t("mobile.calendar.today"), data: today },
      ]}
      header={
        <View style={{ gap: 4 }}>
          <Text size={18} font="semibold">
            {date}
          </Text>
          <Text size={14} color="muted">
            {count > 0
              ? t("tasks.columns.count", { count, formattedCount: count })
              : t("mobile.calendar.free")}
          </Text>
        </View>
      }
    />
  );
}
