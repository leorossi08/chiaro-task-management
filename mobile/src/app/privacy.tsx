import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";

const CONTACT_EMAIL = "chiaro-tasks@protonmail.com";
const SECTIONS = ["who", "data", "why", "where", "retention", "rights"] as const;

export default function PrivacyScreen() {
  const { t } = useTranslation();
  return (
    <Screen title={t("privacy.title")} back>
      {SECTIONS.map((section) => (
        <View key={section} style={{ gap: 4 }}>
          <Text role="heading" font="semibold">
            {t(`privacy.sections.${section}.title`)}
          </Text>
          <Text size={15} color="muted" selectable>
            {t(`privacy.sections.${section}.body`, { email: CONTACT_EMAIL })}
          </Text>
        </View>
      ))}
      <Text size={12} font="mono" color="muted">
        {t("privacy.updatedAt")}
      </Text>
    </Screen>
  );
}
