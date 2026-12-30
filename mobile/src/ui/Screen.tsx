import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconButton } from "./Button";
import { SceneBackground } from "./SceneBackground";
import { Text } from "./Text";
import { useColors } from "./theme";

interface ScreenProps {
  title: string;
  /** Left out on the screens of the bottom bar. */
  back?: boolean;
  children: ReactNode;
  /** Stays in view below the content. */
  footer?: ReactNode;
}

/** A title on top and content that scrolls. */
export function Screen({ title, back = false, children, footer }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();
  // Opened by a link, a screen has nothing before it.
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}
    >
      <SceneBackground />
      <View
        style={{
          minHeight: 64,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingLeft: back ? 4 : 16,
          paddingRight: 16,
          borderBottomWidth: 1,
          borderColor: colors.line,
        }}
      >
        {back ? <IconButton icon={ArrowLeft} label={t("mobile.back")} onPress={leave} /> : null}
        <Text role="heading" size={18} font="semibold" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 16,
          gap: 16,
          paddingBottom: 16 + (footer || !back ? 0 : insets.bottom),
        }}
      >
        {children}
      </ScrollView>
      {footer ? (
        <View
          style={{
            padding: 16,
            paddingBottom: insets.bottom + 16,
            borderTopWidth: 1,
            borderColor: colors.line,
          }}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}
