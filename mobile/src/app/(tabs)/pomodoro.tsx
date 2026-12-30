import { formatTime, stageLength } from "@web/features/pomodoro/timer";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import SkipForward from "lucide-react-native/icons/skip-forward";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAccount } from "@/features/account/AccountProvider";
import { DurationsSheet } from "@/features/pomodoro/DurationsSheet";
import { TomatoIcon } from "@/features/pomodoro/TomatoIcon";
import { usePomodoro } from "@/features/pomodoro/PomodoroProvider";
import { useProjectName } from "@/features/projects/ProjectSheets";
import { BlockedNotice } from "@/features/reminders/ReminderField";
import { useReminders } from "@/features/reminders/Reminders";
import { Button, IconButton } from "@/ui/Button";
import { Screen } from "@/ui/Screen";
import { Label, Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";

export default function PomodoroScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const { state, running, left, toggle, reset, skip } = usePomodoro();
  const { projects, project } = useAccount();
  const { permission, exact, askExact } = useReminders();
  const nameOf = useProjectName();
  const { phase, focusDone } = state;
  const [editing, setEditing] = useState(false);
  // While it runs, the focus belongs to the project that was open at the start.
  const counted = running ? projects.find(({ id }) => id === state.projectId) : project;

  return (
    <Screen title={t("pomodoro.title")}>
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 24 }}>
        <TomatoIcon size={64} />
        <Label>{t(`pomodoro.phases.${phase}`)}</Label>
        <Text role="timer" size={72} font="mono" adjustsFontSizeToFit numberOfLines={1}>
          {formatTime(left)}
        </Text>
        <View
          style={{
            width: "100%",
            maxWidth: 280,
            height: 4,
            borderRadius: 2,
            overflow: "hidden",
            backgroundColor: colors.line,
          }}
        >
          <View
            style={{
              width: `${100 * (1 - left / stageLength(state))}%`,
              height: 4,
              backgroundColor: colors.fg,
            }}
          />
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <IconButton icon={RotateCcw} label={t("pomodoro.reset")} onPress={reset} />
        <View style={{ flex: 1 }}>
          <Button
            variant="primary"
            label={t(running ? "pomodoro.pause" : "pomodoro.start")}
            onPress={toggle}
          />
        </View>
        <IconButton icon={SkipForward} label={t("pomodoro.skip")} onPress={skip} />
      </View>
      <View style={{ alignItems: "center", gap: 4 }}>
        <Text size={13} font="mono" color="muted">
          {t("pomodoro.completed", { done: focusDone })}
        </Text>
        {phase === "focus" && counted ? (
          <Text size={14} color="muted" style={{ textAlign: "center" }}>
            {t("mobile.pomodoro.project", { name: nameOf(counted) })}
          </Text>
        ) : null}
      </View>
      <Button label={t("pomodoro.durations")} onPress={() => setEditing(true)} />
      <DurationsSheet open={editing} onClose={() => setEditing(false)} />
      <BlockedNotice />
      {permission === "granted" && !exact ? (
        <View style={{ gap: 8 }}>
          <Text size={14} color="muted">
            {t("mobile.pomodoro.late")}
          </Text>
          <Button label={t("mobile.pomodoro.exact")} onPress={() => void askExact()} />
        </View>
      ) : null}
    </Screen>
  );
}
