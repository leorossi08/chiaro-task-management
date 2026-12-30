import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { ApiError } from "../../shared/lib/api";
import { downloadFile } from "../../shared/lib/download";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import * as authApi from "./api";
import type { TwoFactor, TwoFactorSetup } from "./api";
import { CodeField } from "./CodeField";

type Step =
  | { name: "status" | "password" | "renew" | "turnOff" }
  | { name: "scan"; setup: TwoFactorSetup }
  | { name: "codes"; codes: string[] };

const STATUS: Step = { name: "status" };

export function TwoFactorSection() {
  const { t, i18n } = useTranslation();
  const [info, setInfo] = useState<TwoFactor | null>(null);
  const [step, setStep] = useState<Step>(STATUS);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .getTwoFactor()
      .then((found) => {
        if (active) setInfo(found);
      })
      // Without an answer the section stays out, and the rest of the profile works.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!info || (!info.available && !info.enabled_at)) return null;

  const day = (iso: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(new Date(iso));

  function go(next: Step) {
    setStep(next);
    setPassword("");
    setCode("");
    setError(null);
  }

  async function run(action: () => Promise<Step>) {
    setError(null);
    setBusy(true);
    try {
      const next = await action();
      if (next.name !== "scan") setInfo(await authApi.getTwoFactor());
      go(next);
    } catch (err) {
      const stale = ["mfa_not_started", "mfa_on", "mfa_off"];
      if (err instanceof ApiError && stale.includes(err.code)) go(STATUS);
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      switch (step.name) {
        case "password":
          return { name: "scan", setup: await authApi.startTwoFactor({ password }) };
        case "scan":
          return { name: "codes", codes: (await authApi.enableTwoFactor({ code })).recovery_codes };
        case "renew": {
          const { recovery_codes: codes } = await authApi.renewRecoveryCodes({ password, code });
          return { name: "codes", codes };
        }
        case "turnOff":
          await authApi.disableTwoFactor({ password, code });
          return STATUS;
        default:
          return step;
      }
    });
  }

  function remove(id: string) {
    void run(async () => {
      await authApi.removeTrustedBrowser(id);
      return STATUS;
    });
  }

  const passwordField = (
    <Input
      id="two-factor-password"
      label={t("auth.fields.password")}
      type="password"
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      required
      autoFocus
      autoComplete="current-password"
    />
  );

  return (
    <section className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      <h3 className="font-mono text-xs uppercase tracking-wider text-muted">
        {t("twoFactor.title")}
      </h3>

      {step.name === "status" ? (
        <>
          <p className="text-sm text-muted">
            {info.enabled_at
              ? `${t("twoFactor.on", { date: day(info.enabled_at) })} ${t("twoFactor.left", { left: info.recovery_codes_left })}`
              : t("twoFactor.description")}
          </p>
          <div className="flex flex-wrap gap-2">
            {info.enabled_at ? (
              <>
                <Button size="sm" onClick={() => go({ name: "renew" })}>
                  {t("twoFactor.renew")}
                </Button>
                <Button size="sm" variant="danger" onClick={() => go({ name: "turnOff" })}>
                  {t("twoFactor.turnOff")}
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => go({ name: "password" })}>
                {t("twoFactor.turnOn")}
              </Button>
            )}
          </div>
          {info.trusted_browsers.length > 0 ? (
            <div>
              <h4 className="text-sm font-medium text-fg">{t("twoFactor.trusted")}</h4>
              <ul>
                {info.trusted_browsers.map((browser) => (
                  <li key={browser.id} className="flex items-center justify-between gap-2 py-1">
                    <span className="min-w-0 text-sm text-fg">
                      {browser.name || t("twoFactor.unknown")}{" "}
                      <span className="text-xs text-muted">
                        {t("twoFactor.until", { date: day(browser.expires_at) })}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => remove(browser.id)}
                    >
                      {t("twoFactor.remove")}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : step.name === "codes" ? (
        <RecoveryCodes codes={step.codes} onDone={() => go(STATUS)} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          {step.name === "scan" ? (
            <>
              <Scan setup={step.setup} />
              <Input
                id="two-factor-code"
                label={t("twoFactor.code")}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="000000"
                minLength={6}
                maxLength={7}
                className="font-mono"
              />
            </>
          ) : (
            <>
              <p className="text-sm text-muted">
                {t(
                  step.name === "password"
                    ? "twoFactor.confirm"
                    : step.name === "renew"
                      ? "twoFactor.renewHint"
                      : "twoFactor.turnOffHint",
                )}
              </p>
              {passwordField}
              {step.name === "password" ? null : (
                <CodeField id="two-factor-code" value={code} onChange={setCode} />
              )}
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => go(STATUS)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={step.name === "turnOff" ? "danger" : "primary"}
              disabled={busy}
            >
              {t(
                step.name === "password"
                  ? "twoFactor.next"
                  : step.name === "scan"
                    ? "twoFactor.turnOn"
                    : step.name === "renew"
                      ? "twoFactor.renew"
                      : "twoFactor.turnOff",
              )}
            </Button>
          </div>
        </form>
      )}

      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function Scan({ setup }: { setup: TwoFactorSetup }) {
  const { t } = useTranslation();
  return (
    <>
      <p className="text-sm text-muted">{t("twoFactor.scan")}</p>
      {/* Dark on white in both themes: some apps cannot read it the other way round. */}
      <div className="self-center rounded-[8px] bg-white p-3">
        <QRCodeSVG value={setup.uri} size={176} title={t("twoFactor.scan")} />
      </div>
      <p className="text-sm text-muted">{t("twoFactor.manual")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 break-all font-mono text-sm text-fg">
          {setup.secret.match(/.{1,4}/g)?.join(" ")}
        </code>
        <CopyButton text={setup.secret} label={t("twoFactor.copyKey")} />
      </div>
      <p className="text-sm text-muted">{t("twoFactor.typeCode")}</p>
    </>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t } = useTranslation();
  const text = codes.join("\n");
  return (
    <>
      <h4 className="text-sm font-medium text-fg">{t("twoFactor.recoveryTitle")}</h4>
      <p className="text-sm text-muted">{t("twoFactor.recoveryHint")}</p>
      <ul className="grid gap-x-6 gap-y-1 rounded-[8px] border border-line p-3 font-mono text-sm text-fg sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={text} label={t("twoFactor.copyCodes")} />
        <Button
          size="sm"
          onClick={() => downloadFile("chiaro-recovery-codes.txt", `${text}\n`, "text/plain")}
        >
          {t("twoFactor.download")}
        </Button>
        <Button size="sm" variant="primary" className="ml-auto" onClick={onDone}>
          {t("twoFactor.saved")}
        </Button>
      </div>
    </>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="sm"
      onClick={() =>
        // When the browser refuses, the text is still there to be selected.
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => undefined,
        )
      }
    >
      {copied ? t("twoFactor.copied") : label}
    </Button>
  );
}
