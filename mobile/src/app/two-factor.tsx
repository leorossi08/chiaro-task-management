import * as Clipboard from "expo-clipboard";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { useAccount } from "@/features/account/AccountProvider";
import { AppCodeField, CodeField } from "@/features/account/CodeField";
import { useRequest } from "@/features/account/useRequest";
import { useLanguage } from "@/i18n";
import { saveFile } from "@/platform/saveFile";
import { ApiError } from "@/sync/api";
import { Button } from "@/ui/Button";
import { ErrorText } from "@/ui/ErrorText";
import { PasswordField } from "@/ui/PasswordField";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";

interface TwoFactor {
  available: boolean;
  enabled_at: string | null;
  recovery_codes_left: number;
  trusted_browsers: { id: string; name: string; expires_at: string }[];
}

interface Setup {
  secret: string;
  uri: string;
}

type Step =
  | { name: "status" | "password" | "renew" | "turnOff" }
  | { name: "key"; setup: Setup }
  | { name: "codes"; codes: string[] };

const STATUS: Step = { name: "status" };

export default function TwoFactorScreen() {
  const { t } = useTranslation();
  const { send } = useAccount();
  const [info, setInfo] = useState<TwoFactor | null>(null);
  const [step, setStep] = useState<Step>(STATUS);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const { busy, error, setError, run } = useRequest();

  const load = useCallback(
    async () => setInfo((await send<TwoFactor>({ path: "/auth/mfa" })).data),
    [send],
  );
  // Only on opening.
  useEffect(() => void run(load), [load]);

  function go(next: Step) {
    setStep(next);
    setPassword("");
    setCode("");
    setError(null);
  }

  async function post<T>(path: string, body: Record<string, string>): Promise<T> {
    return (await send<T>({ method: "POST", path: `/auth/mfa/${path}`, body })).data;
  }

  /** Runs, reads the state again and shows the next step. */
  async function advance(action: () => Promise<Step>) {
    if (busy) return;
    let next: Step | null = null;
    const done = await run(async () => {
      try {
        next = await action();
      } catch (err) {
        const stale = ["mfa_not_started", "mfa_on", "mfa_off"];
        if (err instanceof ApiError && stale.includes(err.code)) {
          setStep(STATUS);
          await load();
        }
        throw err;
      }
    });
    if (!done || !next) return;
    go(next);
    if ((next as Step).name !== "key") await run(load);
  }

  const start = () =>
    advance(async () => ({ name: "key", setup: await post<Setup>("setup", { password }) }));

  const newCodes = (path: string, body: Record<string, string>) =>
    advance(async () => {
      const { recovery_codes: codes } = await post<{ recovery_codes: string[] }>(path, body);
      return { name: "codes", codes };
    });

  const turnOff = () =>
    advance(async () => {
      await post("disable", { password, code });
      return STATUS;
    });

  const remove = (id: string) =>
    advance(async () => {
      await send({ method: "DELETE", path: `/auth/mfa/trusted-browsers/${id}` });
      return STATUS;
    });

  const cancel = <Button label={t("common.cancel")} disabled={busy} onPress={() => go(STATUS)} />;

  return (
    <Screen title={t("twoFactor.title")} back>
      {step.name === "status" ? (
        <Status info={info} busy={busy} onGo={go} onRemove={(id) => void remove(id)} />
      ) : step.name === "codes" ? (
        <RecoveryCodes codes={step.codes} onDone={() => go(STATUS)} />
      ) : step.name === "key" ? (
        <>
          <SecretKey setup={step.setup} />
          <AppCodeField
            value={code}
            onChange={setCode}
            onSubmit={() => void newCodes("enable", { code })}
          />
          <ErrorText>{error}</ErrorText>
          <Button
            variant="primary"
            label={t("twoFactor.turnOn")}
            loading={busy}
            disabled={!code}
            onPress={() => void newCodes("enable", { code })}
          />
          {cancel}
        </>
      ) : step.name === "password" ? (
        <>
          <Text color="muted">{t("twoFactor.confirm")}</Text>
          <PasswordField
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => void start()}
          />
          <ErrorText>{error}</ErrorText>
          <Button
            variant="primary"
            label={t("twoFactor.next")}
            loading={busy}
            disabled={!password}
            onPress={() => void start()}
          />
          {cancel}
        </>
      ) : (
        <PasswordAndCode
          renewing={step.name === "renew"}
          password={password}
          code={code}
          busy={busy}
          error={error}
          onPassword={setPassword}
          onCode={setCode}
          onSubmit={() =>
            void (step.name === "renew" ? newCodes("recovery-codes", { password, code }) : turnOff())
          }
          cancel={cancel}
        />
      )}
      {step.name === "status" ? <ErrorText>{error}</ErrorText> : null}
    </Screen>
  );
}

interface StatusProps {
  info: TwoFactor | null;
  busy: boolean;
  onGo: (step: Step) => void;
  onRemove: (browserId: string) => void;
}

function Status({ info, busy, onGo, onRemove }: StatusProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  const day = (iso: string) => new Date(iso).toLocaleDateString(language);

  if (!info?.enabled_at) {
    return (
      <>
        <Text color="muted">{t("twoFactor.description")}</Text>
        {info && !info.available ? <ErrorText>{t("errors.mfa_unavailable")}</ErrorText> : null}
        <Button
          variant="primary"
          label={t("twoFactor.turnOn")}
          loading={busy}
          disabled={!info?.available}
          onPress={() => onGo({ name: "password" })}
        />
      </>
    );
  }
  return (
    <>
      <Text>{t("twoFactor.on", { date: day(info.enabled_at) })}</Text>
      <Text color="muted">{t("twoFactor.left", { left: info.recovery_codes_left })}</Text>
      <Button label={t("twoFactor.renew")} onPress={() => onGo({ name: "renew" })} />
      <Button
        variant="danger"
        label={t("twoFactor.turnOff")}
        onPress={() => onGo({ name: "turnOff" })}
      />
      {info.trusted_browsers.length > 0 ? (
        <Text role="heading" font="semibold">
          {t("twoFactor.trusted")}
        </Text>
      ) : null}
      {info.trusted_browsers.map((browser) => (
        <View key={browser.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text>{browser.name || t("twoFactor.unknown")}</Text>
            <Text size={13} color="muted">
              {t("twoFactor.until", { date: day(browser.expires_at) })}
            </Text>
          </View>
          <Button
            label={t("twoFactor.remove")}
            disabled={busy}
            onPress={() => onRemove(browser.id)}
          />
        </View>
      ))}
    </>
  );
}

function SecretKey({ setup }: { setup: Setup }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  // On the same phone there is nothing to scan: the link opens the authenticator app.
  const open = () => {
    setFailed(false);
    Linking.openURL(setup.uri).catch(() => setFailed(true));
  };
  return (
    <>
      <Text color="muted">{t("mobile.twoFactor.openHint")}</Text>
      <Button label={t("mobile.twoFactor.open")} onPress={open} />
      {failed ? <ErrorText>{t("mobile.twoFactor.noApp")}</ErrorText> : null}
      <Text color="muted">{t("twoFactor.manual")}</Text>
      <Text font="mono" selectable>
        {setup.secret.match(/.{1,4}/g)?.join(" ")}
      </Text>
      <CopyButton text={setup.secret} label={t("twoFactor.copyKey")} />
      <Text color="muted">{t("twoFactor.typeCode")}</Text>
    </>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const { busy, error, run } = useRequest();
  const text = codes.join("\n");
  const save = () => run(async () => void (await saveFile("chiaro-recovery-codes.txt", text, "text/plain")));
  return (
    <>
      <Text role="heading" size={18} font="semibold">
        {t("twoFactor.recoveryTitle")}
      </Text>
      <Text color="muted">{t("twoFactor.recoveryHint")}</Text>
      <Text font="mono" selectable style={{ lineHeight: 28 }}>
        {text}
      </Text>
      <CopyButton text={text} label={t("twoFactor.copyCodes")} />
      <Button label={t("twoFactor.download")} loading={busy} onPress={() => void save()} />
      <ErrorText>{error}</ErrorText>
      <Button variant="primary" label={t("twoFactor.saved")} onPress={onDone} />
    </>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = () => void Clipboard.setStringAsync(text).then(() => setCopied(true));
  return <Button label={copied ? t("twoFactor.copied") : label} onPress={copy} />;
}

interface PasswordAndCodeProps {
  /** New recovery codes, or turning it off. */
  renewing: boolean;
  password: string;
  code: string;
  busy: boolean;
  error: string | null;
  onPassword: (password: string) => void;
  onCode: (code: string) => void;
  onSubmit: () => void;
  cancel: React.ReactNode;
}

function PasswordAndCode(props: PasswordAndCodeProps) {
  const { renewing, password, code, busy, error, onPassword, onCode, onSubmit, cancel } = props;
  const { t } = useTranslation();
  return (
    <>
      <Text color="muted">{t(renewing ? "twoFactor.renewHint" : "twoFactor.turnOffHint")}</Text>
      <PasswordField value={password} onChangeText={onPassword} />
      <CodeField value={code} onChange={onCode} onSubmit={onSubmit} />
      <ErrorText>{error}</ErrorText>
      <Button
        variant={renewing ? "primary" : "danger"}
        label={t(renewing ? "twoFactor.renew" : "twoFactor.turnOff")}
        loading={busy}
        disabled={!password || !code}
        onPress={onSubmit}
      />
      {cancel}
    </>
  );
}
