import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { biometrics } from "@/platform/biometrics";
import { Choice } from "@/ui/Choice";
import { ErrorText } from "@/ui/ErrorText";
import { Text } from "@/ui/Text";
import { lock } from "./lock";
import { useLockEnabled } from "./LockGate";

export function LockField() {
  const { t } = useTranslation();
  const enabled = useLockEnabled();
  const [missing, setMissing] = useState(false);

  /** Turning it off also asks, or anyone holding the phone could do it. */
  async function change(next: "on" | "off") {
    if ((next === "on") === enabled) return;
    const available = await biometrics.available();
    setMissing(!available);
    if (available && (await biometrics.ask(t("mobile.lock.prompt")))) lock.set(next === "on");
  }

  return (
    <View style={{ gap: 8 }}>
      <Choice
        label={t("mobile.lock.title")}
        value={enabled ? "on" : "off"}
        options={[
          { value: "off", label: t("mobile.lock.off") },
          { value: "on", label: t("mobile.lock.on") },
        ]}
        onChange={(next) => void change(next)}
      />
      <Text size={13} color="muted">
        {t("mobile.lock.explain")}
      </Text>
      <ErrorText>{missing ? t("mobile.lock.missing") : null}</ErrorText>
    </View>
  );
}
