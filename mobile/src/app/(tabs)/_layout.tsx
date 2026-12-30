import { formatTime } from "@web/features/pomodoro/timer";
import { useRouter } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChartColumn from "lucide-react-native/icons/chart-column";
import Columns3 from "lucide-react-native/icons/columns-3";
import User from "lucide-react-native/icons/user";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAccount } from "@/features/account/AccountProvider";
import { PomodoroProvider, usePomodoro } from "@/features/pomodoro/PomodoroProvider";
import { TomatoIcon } from "@/features/pomodoro/TomatoIcon";
import { ReminderScheduler } from "@/features/reminders/Reminders";
import { WidgetRefresher } from "@/features/widget/WidgetRefresher";
import { notices } from "@/platform/notifications";
import { FONTS } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function TabsLayout() {
  return (
    <PomodoroProvider>
      <ReminderScheduler />
      <WidgetRefresher />
      <TabBar />
    </PomodoroProvider>
  );
}

function TabBar() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tasks } = useAccount();
  const { running, left } = usePomodoro();
  const latest = useRef(tasks);
  latest.current = tasks;

  useEffect(
    () =>
      notices.onTap((link) => {
        const id = link.split("id=")[1];
        // The task may have been deleted since the reminder was made.
        if (!id || latest.current.some((task) => task.id === id)) router.push(link as "/");
      }),
    [router],
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.fg,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: { fontFamily: FONTS.regular, fontSize: 10, letterSpacing: -0.4 },
        tabBarStyle: {
          height: 60 + insets.bottom,
          backgroundColor: colors.bg,
          borderColor: colors.line,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("navigation.board"),
          tabBarIcon: ({ color }) => <Columns3 size={20} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: t("mobile.calendar.title"),
          tabBarIcon: ({ color }) => <CalendarDays size={20} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="pomodoro"
        options={{
          title: t("pomodoro.title"),
          // The time stays in sight on the other screens.
          tabBarLabel: running ? formatTime(left) : t("pomodoro.title"),
          tabBarIcon: ({ color }) => <TomatoIcon size={22} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: t("navigation.stats"),
          tabBarIcon: ({ color }) => <ChartColumn size={20} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("navigation.profile"),
          tabBarIcon: ({ color }) => <User size={20} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
