import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { session } from "@/currentSession";
import { useLanguage } from "@/i18n";
import { ApiError } from "@/sync/api";
import { Button } from "@/ui/Button";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { PasswordField } from "@/ui/PasswordField";
import { Text } from "@/ui/Text";
import { TextLink } from "@/ui/TextLink";
import { useColors } from "@/ui/theme";
import { CodeStep } from "./CodeStep";
import { useRequest } from "./useRequest";

type Mode = "login" | "register" | "forgot";

interface AuthFormProps {
  /** Signing in again after the access ended: only this account fits the tasks on the phone. */
  lockedEmail?: string;
  onDone?: () => void;
}

export function AuthForm({ lockedEmail, onDone }: AuthFormProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const router = useRouter();
  const language = useLanguage();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(lockedEmail ?? "");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const { busy, error, setError, run } = useRequest();

  function change(next: Mode) {
    setMode(next);
    setError(null);
    setSent(false);
  }

  async function submit() {
    if (busy) return;
    let missingCode = false;
    const done = await run(async () => {
      if (mode === "login") {
        try {
          await session.login(email, password);
        } catch (err) {
          if (!(err instanceof ApiError && err.challenge)) throw err;
          missingCode = true;
          setChallenge(err.challenge);
        }
      }
      else if (mode === "register") await session.register(name, email, password);
      else await session.forgotPassword(email, language);
    });
    if (!done || missingCode) return;
    if (mode === "forgot") setSent(true);
    else onDone?.();
  }

  if (challenge) {
    const leave = (reason: string | null) => {
      setChallenge(null);
      setPassword("");
      setError(reason);
    };
    return <CodeStep challenge={challenge} onLeave={leave} onDone={onDone} />;
  }

  return (
    <View style={{ gap: 16 }}>
      {mode === "forgot" ? (
        <Text size={14} color="muted">
          {t("auth.forgot.hint")}
        </Text>
      ) : lockedEmail ? null : (
        <View role="tablist" style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.line }}>
          {(["login", "register"] as const).map((tab) => (
            <Pressable
              key={tab}
              role="tab"
              aria-selected={mode === tab}
              onPress={() => change(tab)}
              style={{
                flex: 1,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderBottomWidth: 2,
                borderColor: mode === tab ? colors.fg : "transparent",
              }}
            >
              <Text font="medium" color={mode === tab ? "fg" : "muted"}>
                {t(`auth.${tab}.tab`)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {mode === "register" ? (
        <Field
          label={t("auth.fields.name")}
          placeholder={t("auth.fields.namePlaceholder")}
          value={name}
          onChangeText={setName}
          autoComplete="name"
          maxLength={80}
        />
      ) : null}
      <Field
        label={t("auth.fields.email")}
        placeholder={t("auth.fields.emailPlaceholder")}
        value={email}
        onChangeText={setEmail}
        readOnly={Boolean(lockedEmail)}
        inputMode="email"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
      />
      {mode === "forgot" ? null : (
        <PasswordField
          placeholder={t(`auth.${mode}.passwordPlaceholder`)}
          value={password}
          onChangeText={setPassword}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          onSubmitEditing={() => void submit()}
        />
      )}

      <ErrorText>{error}</ErrorText>
      {sent ? (
        <Text size={14} role="status">
          {t("auth.forgot.sent")}
        </Text>
      ) : null}
      {mode === "register" ? (
        <Text size={13} color="muted">
          {t("privacy.signupNotice")}
        </Text>
      ) : null}

      <Button
        variant="primary"
        label={t(`auth.${mode}.submit`)}
        loading={busy}
        disabled={!email.trim() || (mode !== "forgot" && !password)}
        onPress={() => void submit()}
      />
      {mode === "register" ? null : (
        <TextLink
          label={t(mode === "forgot" ? "auth.forgot.back" : "auth.forgot.link")}
          onPress={() => change(mode === "forgot" ? "login" : "forgot")}
        />
      )}
      {lockedEmail ? null : (
        <TextLink label={t("mobile.auth.read")} onPress={() => router.push("/privacy")} />
      )}
    </View>
  );
}
