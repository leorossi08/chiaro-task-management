import {
  hasStarted,
  MAX_MINUTES,
  minutesOf,
  type Phase,
} from "@web/features/pomodoro/timer";
import Minus from "lucide-react-native/icons/minus";
import Plus from "lucide-react-native/icons/plus";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput, View } from "react-native";
import { IconButton } from "@/ui/Button";
import { Sheet } from "@/ui/Sheet";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
import { usePomodoro } from "./PomodoroProvider";

const PHASES: Phase[] = ["focus", "shortBreak", "longBreak"];

/** How many minutes each stage lasts. */
export function DurationsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const { state, setMinutes } = usePomodoro();
  // What is being typed, which may be empty for a moment.
  const [typing, setTyping] = useState<{ phase: Phase; text: string } | null>(null);

  return (
    <Sheet open={open} title={t("pomodoro.durations")} onClose={onClose}>
      {PHASES.map((phase) => {
        const name = t(`pomodoro.phases.${phase}`);
        const value = minutesOf(state, phase);
        return (
          <View key={phase} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ flex: 1 }}>{name}</Text>
            <IconButton
              icon={Minus}
              label={t("pomodoro.less", { phase: name })}
              disabled={value <= 1}
              onPress={() => setMinutes(phase, value - 1)}
            />
            <TextInput
              aria-label={name}
              keyboardType="number-pad"
              maxLength={3}
              selectTextOnFocus
              value={typing?.phase === phase ? typing.text : String(value)}
              onChangeText={(input) => {
                const text = input.replace(/\D/g, "");
                setTyping({ phase, text });
                if (Number(text) >= 1) setMinutes(phase, Number(text));
              }}
              onBlur={() => setTyping(null)}
              style={{
                width: 64,
                height: 48,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.line,
                color: colors.fg,
                textAlign: "center",
                fontSize: 18,
              }}
            />
            <IconButton
              icon={Plus}
              label={t("pomodoro.more", { phase: name })}
              disabled={value >= MAX_MINUTES[phase]}
              onPress={() => setMinutes(phase, value + 1)}
            />
          </View>
        );
      })}
      {hasStarted(state) ? (
        <Text size={13} color="muted" style={{ textAlign: "center" }}>
          {t("pomodoro.nextStage")}
        </Text>
      ) : null}
    </Sheet>
  );
}
