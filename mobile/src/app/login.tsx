import { useTranslation } from "react-i18next";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthForm } from "@/features/account/AuthForm";
import { LogoBars } from "@/ui/Logo";
import { SceneBackground } from "@/ui/SceneBackground";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function LoginScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      <SceneBackground />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
          gap: 32,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={{ alignItems: "center", gap: 14 }}>
          <LogoBars height={52} />
          <Text size={34} font="medium" style={{ letterSpacing: -0.8 }}>
            {t("app.brand").toLowerCase()}
          </Text>
          <Text size={14} color="muted" style={{ textAlign: "center" }}>
            {t("app.tagline")}
          </Text>
        </View>
        <AuthForm />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
