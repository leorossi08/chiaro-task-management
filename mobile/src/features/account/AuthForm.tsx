import { useRouter } from "expo-router";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { session } from "@/currentSession";
import { useLanguage } from "@/i18n";
import { Button, IconButton } from "@/ui/Button";
import { ErrorText } from "@/ui/ErrorText";
import { Field } from "@/ui/Field";
import { Text } from "@/ui/Text";
import { useColors } from "@/ui/theme";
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
  const [visible, setVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const { busy, error, setError, run } = useRequest();

  function change(next: Mode) {
    setMode(next);
    setError(null);
    setSent(false);
  }

  async function submit() {
    if (busy) return;
    const done = await run(async () => {
      if (mode === "login") await session.login(email, password);
      else if (mode === "register") await session.register(name, email, password);
      else await session.forgotPassword(email, language);
    });
    if (!done) return;
    if (mode === "forgot") setSent(true);
    else onDone?.();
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
        <Field
          label={t("auth.fields.password")}
          placeholder={t(`auth.${mode}.passwordPlaceholder`)}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          maxLength={128}
          onSubmitEditing={() => void submit()}
          trailing={
            <IconButton
              icon={visible ? EyeOff : Eye}
              label={t(visible ? "mobile.auth.hidePassword" : "mobile.auth.showPassword")}
              onPress={() => setVisible(!visible)}
            />
          }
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

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      role="link"
      onPress={onPress}
      style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
    >
      <Text size={14} color="muted" style={{ textDecorationLine: "underline" }}>
        {label}
      </Text>
    </Pressable>
  );
}
