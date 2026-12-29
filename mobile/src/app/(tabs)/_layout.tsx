import { Tabs } from "expo-router/js-tabs";
import Columns3 from "lucide-react-native/icons/columns-3";
import User from "lucide-react-native/icons/user";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONTS } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function TabsLayout() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.fg,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: { fontFamily: FONTS.regular, fontSize: 12 },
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
        name="profile"
        options={{
          title: t("navigation.profile"),
          tabBarIcon: ({ color }) => <User size={20} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
