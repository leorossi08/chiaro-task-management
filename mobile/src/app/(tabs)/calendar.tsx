import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MonthView } from "@/features/calendar/MonthView";
import { TodayView } from "@/features/calendar/TodayView";
import { WeekView } from "@/features/calendar/WeekView";
import { Pager } from "@/ui/Pager";
import { SceneBackground } from "@/ui/SceneBackground";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

const VIEWS = ["today", "week", "month"] as const;
const PAGES = [
  { key: "today", content: <TodayView /> },
  { key: "week", content: <WeekView /> },
  { key: "month", content: <MonthView /> },
];

export default function CalendarScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const position = useSharedValue(0);
  /** The line under the tabs follows the finger. */
  const line = useAnimatedStyle(() => ({ left: `${(position.value * 100) / VIEWS.length}%` }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <SceneBackground />
      <View
        role="tablist"
        style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.line }}
      >
        {VIEWS.map((value, at) => {
          const selected = at === index;
          return (
            <Pressable
              key={value}
              role="tab"
              aria-selected={selected}
              onPress={() => setIndex(at)}
              style={{ flex: 1, height: 56, alignItems: "center", justifyContent: "center" }}
            >
              <Text font="medium" color={selected ? "fg" : "muted"}>
                {t(`mobile.calendar.${value}`)}
              </Text>
            </Pressable>
          );
        })}
        <Animated.View
          style={[
            {
              position: "absolute",
              bottom: 0,
              width: `${100 / VIEWS.length}%`,
              height: 2,
              backgroundColor: colors.fg,
            },
            line,
          ]}
        />
      </View>
      <Pager index={index} onIndex={setIndex} position={position} pages={PAGES} />
    </View>
  );
}
