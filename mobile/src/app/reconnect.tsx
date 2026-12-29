import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAccount } from "@/features/account/AccountProvider";
import { AuthForm } from "@/features/account/AuthForm";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";

export default function ReconnectScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAccount();
  return (
    <Screen title={t("mobile.sync.signIn")} back>
      <Text color="muted">{t("mobile.sync.explain.login")}</Text>
      <AuthForm lockedEmail={user.email} onDone={() => router.back()} />
    </Screen>
  );
}
