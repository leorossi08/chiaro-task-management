import { reminderOptions } from "@web/shared/lib/reminder";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import LogOut from "lucide-react-native/icons/log-out";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { session } from "@/currentSession";
import { DeleteAccountRow, DownloadDataRow } from "@/features/account/AccountDataRows";
import { useAccount } from "@/features/account/AccountProvider";
import { LockField } from "@/features/lock/LockField";
import { BlockedNotice } from "@/features/reminders/ReminderField";
import { useReminders } from "@/features/reminders/Reminders";
import { useSyncStatus } from "@/features/sync/useSyncStatus";
import { changeLanguage, LANGUAGES, useLanguage } from "@/i18n";
import { Button, Row } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { THEME_CHOICES, useThemeChoice } from "@/ui/theme";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, outbox, store, usualReminder } = useAccount();
  const status = useSyncStatus();
  const language = useLanguage();
  const { choice, choose } = useThemeChoice();
  const { ask } = useReminders();
  const [leaving, setLeaving] = useState(false);
  const themeLabels = {
    system: t("mobile.profile.system"),
    light: t("theme.light"),
    dark: t("theme.dark"),
  };

  return (
    <Screen title={t("auth.profile.title")}>
      <View style={{ gap: 2 }}>
        <Text size={20} font="semibold">
          {user.name}
        </Text>
        <Text size={14} color="muted">
          {user.email}
        </Text>
      </View>
      <Choice
        label={t("mobile.profile.theme")}
        value={choice}
        options={THEME_CHOICES.map((value) => ({ value, label: themeLabels[value] }))}
        onChange={choose}
      />
      <Choice
        label={t("language.title")}
        value={language}
        options={LANGUAGES}
        onChange={changeLanguage}
      />
      <View style={{ gap: 8 }}>
        <Choice
          wrap
          label={t("tasks.reminder.title")}
          value={usualReminder}
          options={reminderOptions(true).map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
          onChange={(reminder) => {
            const at = new Date().toISOString();
            void store.write({ type: "user.update", id: "me", at, reminder });
            if (reminder !== "off") void ask();
          }}
        />
        <Text size={13} color="muted">
          {t("mobile.reminders.explain")}
        </Text>
        <BlockedNotice />
      </View>
      <LockField />
      <View style={{ marginHorizontal: -12 }}>
        <Row
          icon={RefreshCw}
          label={t("mobile.sync.title")}
          detail={status.label}
          onPress={() => router.push("/sync")}
        />
        <Row
          icon={ShieldCheck}
          label={t("privacy.title")}
          onPress={() => router.push("/privacy")}
        />
        <DownloadDataRow />
        <Row icon={LogOut} danger label={t("auth.profile.logout")} onPress={() => setLeaving(true)} />
        <DeleteAccountRow />
      </View>
      <Text size={12} font="mono" color="subtle">
        {t("mobile.profile.version", { version: Constants.expoConfig?.version ?? "" })}
      </Text>
      <Sheet
        open={leaving}
        title={t("mobile.profile.leave")}
        onClose={() => setLeaving(false)}
      >
        <Text color="muted">{t("mobile.profile.leaveWarning")}</Text>
        {outbox.length > 0 ? (
          <Text color="danger">{t("mobile.profile.leavePending", { count: outbox.length })}</Text>
        ) : null}
        <Button variant="danger" label={t("auth.profile.logout")} onPress={() => void session.logout()} />
        <Button label={t("common.cancel")} onPress={() => setLeaving(false)} />
      </Sheet>
    </Screen>
  );
}
