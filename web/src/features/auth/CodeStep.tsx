import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { ApiError } from "../../shared/lib/api";
import { Button } from "../../shared/ui/Button";
import { useAuth } from "./AuthContext";
import { CodeField } from "./CodeField";
import { PRIVACY_CONTACT_EMAIL } from "./PrivacySections";

interface CodeStepProps {
  challenge: string;
  /** Back to the password, with a reason when the time is over. */
  onLeave: (reason: string | null) => void;
}

/** Second part of the sign-in, after the right password. */
export function CodeStep({ challenge, onLeave }: CodeStepProps) {
  const { verifyLogin } = useAuth();
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [trust, setTrust] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await verifyLogin(challenge, code, trust);
    } catch (err) {
      const message = translateApiError(err, t);
      if (err instanceof ApiError && err.code === "mfa_expired") return onLeave(message);
      setError(message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-fg">{t("twoFactor.title")}</h2>
      <CodeField
        id="auth-code"
        value={code}
        onChange={setCode}
        autoFocus
        hint={(recovery) => t(recovery ? "twoFactor.signInRecovery" : "twoFactor.signInHint")}
      />
      <label className="flex cursor-pointer items-center gap-2 text-sm text-fg">
        <input
          type="checkbox"
          checked={trust}
          onChange={(e) => setTrust(e.target.checked)}
          className="h-4 w-4 accent-fg"
        />
        {t("twoFactor.trust")}
      </label>
      {error ? (
        <p
          role="alert"
          className="rounded-[8px] border border-danger-line bg-danger-bg px-3 py-2 text-xs text-danger"
        >
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button onClick={() => onLeave(null)}>{t("twoFactor.back")}</Button>
        <Button type="submit" variant="primary" disabled={submitting} className="flex-1">
          {submitting ? t("common.wait") : t("twoFactor.submit")}
        </Button>
      </div>
      <p className="text-xs text-muted">{t("twoFactor.lost", { email: PRIVACY_CONTACT_EMAIL })}</p>
    </form>
  );
}
