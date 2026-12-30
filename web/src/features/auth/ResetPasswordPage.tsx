import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Logo } from "../../shared/ui/Logo";
import { resetPassword } from "./api";

interface Props {
  token: string;
  /** `changed` is false when the person gave up. */
  onDone: (changed: boolean) => void;
}

export function ResetPasswordPage({ token, onDone }: Props) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await resetPassword({ token, password });
      onDone(true);
    } catch (err) {
      setError(translateApiError(err, t));
      setSubmitting(false);
    }
  }

  return (
    <main className="scene-page flex min-h-[100dvh] flex-col items-center justify-center bg-bg px-4 py-8 text-fg">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-center">
          <Logo variant="stacked" className="text-4xl" />
        </h1>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 rounded-[8px] border border-line bg-surface p-5 sm:p-6"
        >
          <h2 className="text-sm font-medium">{t("auth.reset.title")}</h2>
          <Input
            id="reset-password"
            label={t("auth.reset.password")}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("auth.register.passwordPlaceholder")}
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
          />
          {error ? (
            <p
              role="alert"
              className="rounded-[8px] border border-danger-line bg-danger-bg px-3 py-2 text-xs text-danger"
            >
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={submitting} className="w-full">
            {submitting ? t("common.wait") : t("auth.reset.submit")}
          </Button>
          <button
            type="button"
            onClick={() => onDone(false)}
            className="cursor-pointer text-center text-xs text-muted underline hover:text-fg"
          >
            {t("auth.forgot.back")}
          </button>
        </form>
      </div>
    </main>
  );
}
