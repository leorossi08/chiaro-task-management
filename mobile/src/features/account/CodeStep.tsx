import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CONTACT_EMAIL } from "@/contact";
import { session } from "@/currentSession";
import { errorMessage } from "@/i18n";
import { ApiError } from "@/sync/api";
import { Button } from "@/ui/Button";
import { ErrorText } from "@/ui/ErrorText";
import { Text } from "@/ui/Text";
import { CodeField } from "./CodeField";
import { useRequest } from "./useRequest";

interface CodeStepProps {
  challenge: string;
  /** Back to the password, with a reason when the time is over. */
  onLeave: (reason: string | null) => void;
  onDone?: () => void;
}

/** Second part of the sign-in, after the right password. */
export function CodeStep({ challenge, onLeave, onDone }: CodeStepProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const { busy, error, run } = useRequest();

  async function submit() {
    if (busy || !code) return;
    let expired = false;
    const done = await run(async () => {
      try {
        await session.verifyLogin(challenge, code);
      } catch (err) {
        expired = err instanceof ApiError && err.code === "mfa_expired";
        throw err;
      }
    });
    if (done) onDone?.();
    else if (expired) onLeave(errorMessage("mfa_expired"));
  }

  return (
    <View style={{ gap: 16 }}>
      <Text role="heading" size={18} font="semibold">
        {t("twoFactor.title")}
      </Text>
      <Text size={14} color="muted">
        {t("twoFactor.signInHint")}
      </Text>
      <CodeField value={code} onChange={setCode} onSubmit={() => void submit()} />
      <ErrorText>{error}</ErrorText>
      <Button
        variant="primary"
        label={t("twoFactor.submit")}
        loading={busy}
        disabled={!code}
        onPress={() => void submit()}
      />
      <Button label={t("twoFactor.back")} disabled={busy} onPress={() => onLeave(null)} />
      <Text size={13} color="muted" selectable>
        {t("twoFactor.lost", { email: CONTACT_EMAIL })}
      </Text>
    </View>
  );
}
