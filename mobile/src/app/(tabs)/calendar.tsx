import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MonthView } from "@/features/calendar/MonthView";
import { TodayView } from "@/features/calendar/TodayView";
import { SceneBackground } from "@/ui/SceneBackground";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const VIEWS = ["today", "month"] as const;

export default function CalendarScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<(typeof VIEWS)[number]>("today");

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <SceneBackground />
      <View
        role="tablist"
        style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.line }}
      >
        {VIEWS.map((value) => {
          const selected = value === view;
          return (
            <Pressable
              key={value}
              role="tab"
              aria-selected={selected}
              onPress={() => setView(value)}
              style={{
                flex: 1,
                height: 56,
                alignItems: "center",
                justifyContent: "center",
                borderBottomWidth: 2,
                borderColor: selected ? colors.fg : "transparent",
              }}
            >
              <Text font="medium" color={selected ? "fg" : "muted"}>
                {t(`mobile.calendar.${value}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {view === "today" ? <TodayView /> : <MonthView />}
    </View>
  );
}
