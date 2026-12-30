import { SCENES } from "@web/shared/theme/scene";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import KeyRound from "lucide-react-native/icons/key-round";
import Languages from "lucide-react-native/icons/languages";
import LogOut from "lucide-react-native/icons/log-out";
import Palette from "lucide-react-native/icons/palette";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { session } from "@/currentSession";
import { DeleteAccountRow, DownloadDataRow } from "@/features/account/AccountDataRows";
import { useAccount } from "@/features/account/AccountProvider";
import { useUnsentNotes } from "@/features/notes/useNotes";
import { LockField } from "@/features/lock/LockField";
import { BlockedNotice } from "@/features/reminders/ReminderField";
import { ReminderOptions } from "@/features/reminders/ReminderOptions";
import { useReminders } from "@/features/reminders/Reminders";
import { useSyncStatus } from "@/features/sync/useSyncStatus";
import { changeLanguage, LANGUAGES, useLanguage } from "@/i18n";
import { Button, Row } from "@/ui/Button";
import { Choice } from "@/ui/Choice";
import { Screen } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";
import { Flag } from "@/ui/Flag";
import { SceneIcon } from "@/ui/SceneIcon";
import { Label, Text } from "@/ui/Text";
import { ToneField } from "@/ui/ToneField";
import { FONT_SIZES, THEME_CHOICES, useFontSize, useScene, useThemeChoice, useTone } from "@/ui/theme";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, outbox, store, usualReminders, needsLogin } = useAccount();
  const unsent = outbox.length + useUnsentNotes().count;
  const status = useSyncStatus();
  const language = useLanguage();
  const { choice, choose } = useThemeChoice();
  const { fontSize, chooseFontSize } = useFontSize();
  const { ask } = useReminders();
  const { scene, chooseScene } = useScene();
  const [leaving, setLeaving] = useState(false);
  const [picking, setPicking] = useState<"appearance" | "language" | null>(null);
  const toneName = t(`theme.tones.${useTone().tone}`);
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
      <View style={{ marginHorizontal: -12 }}>
        <Row
          icon={Palette}
          label={t("theme.appearance")}
          detail={scene === "none" ? toneName : `${toneName} · ${t(`theme.scenes.${scene}`)}`}
          mark={scene === "none" ? null : <SceneIcon scene={scene} selected={false} />}
          onPress={() => setPicking("appearance")}
        />
        <Row
          icon={Languages}
          label={t("language.title")}
          detail={LANGUAGES.find((option) => option.value === language)?.label}
          mark={<Flag language={language} />}
          onPress={() => setPicking("language")}
        />
      </View>
      <Choice
        label={t("theme.fontSize")}
        value={fontSize}
        options={FONT_SIZES.map((value) => ({ value, label: t(`theme.fontSizes.${value}`) }))}
        onChange={chooseFontSize}
      />
      <View style={{ gap: 8 }}>
        <Label>{t("tasks.reminder.title")}</Label>
        <ReminderOptions
          due={null}
          label={t("tasks.reminder.title")}
          value={usualReminders}
          onChange={(reminders) => {
            const at = new Date().toISOString();
            void store.write({ type: "user.update", id: "me", at, reminders });
            if (reminders.length > 0) void ask();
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
          icon={KeyRound}
          label={t("twoFactor.title")}
          onPress={() => router.push(needsLogin ? "/reconnect" : "/two-factor")}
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
        open={picking === "appearance"}
        title={t("theme.appearance")}
        onClose={() => setPicking(null)}
      >
        <Choice
          label={t("mobile.profile.theme")}
          value={choice}
          options={THEME_CHOICES.map((value) => ({ value, label: themeLabels[value] }))}
          onChange={choose}
        />
        <ToneField />
        <Choice
          label={t("theme.scene")}
          value={scene}
          options={SCENES.map((value) => ({
            value,
            label: t(`theme.scenes.${value}`),
            icon: (selected: boolean) => <SceneIcon scene={value} selected={selected} />,
          }))}
          onChange={chooseScene}
          wrap
        />
      </Sheet>
      <Sheet
        open={picking === "language"}
        title={t("language.title")}
        onClose={() => setPicking(null)}
      >
        <Choice
          label={t("language.title")}
          hideLabel
          value={language}
          options={LANGUAGES.map((option) => ({
            ...option,
            icon: () => <Flag language={option.value} />,
          }))}
          onChange={(next) => {
            changeLanguage(next);
            setPicking(null);
          }}
        />
      </Sheet>
      <Sheet
        open={leaving}
        title={t("mobile.profile.leave")}
        onClose={() => setLeaving(false)}
      >
        <Text color="muted">{t("mobile.profile.leaveWarning")}</Text>
        {unsent > 0 ? (
          <Text color="danger">{t("mobile.profile.leavePending", { count: unsent })}</Text>
        ) : null}
        <Button variant="danger" label={t("auth.profile.logout")} onPress={() => void session.logout()} />
        <Button label={t("common.cancel")} onPress={() => setLeaving(false)} />
      </Sheet>
    </Screen>
  );
}
