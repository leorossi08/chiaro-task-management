import { ThemeToggle } from "../../shared/theme/ThemeToggle";
import { Logo } from "../../shared/ui/Logo";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { Footer } from "../../shared/layout/Footer";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { useAuth } from "./AuthContext";
import { PrivacyModal } from "./PrivacyModal";

export function AuthPage() {
  const { login, register } = useAuth();
  const { t } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-bg text-fg">
      <header className="shrink-0 border-b border-line bg-bg/95 pt-safe">
        <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-1.5">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center sm:mb-8">
            <h1>
              <Logo variant="stacked" className="text-4xl" />
            </h1>
            <p className="mt-1.5 text-sm text-muted">{t("app.tagline")}</p>
          </div>

          <div className="rounded-[8px] border border-line bg-surface p-5 sm:p-6">
            <div className="mb-5 sm:mb-6 flex gap-2 border-b border-line pb-4">
              <Button
                variant={mode === "login" ? "primary" : "secondary"}
                size="sm"
                className="flex-1"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
              >
                {t("auth.login.tab")}
              </Button>
              <Button
                variant={mode === "register" ? "primary" : "secondary"}
                size="sm"
                className="flex-1"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
              >
                {t("auth.register.tab")}
              </Button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === "register" ? (
                <Input
                  id="auth-name"
                  label={t("auth.fields.name")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("auth.fields.namePlaceholder")}
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              ) : null}

              <Input
                id="auth-email"
                label={t("auth.fields.email")}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.fields.emailPlaceholder")}
                required
                autoComplete="email"
              />

              <Input
                id="auth-password"
                label={t("auth.fields.password")}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register"
                    ? t("auth.register.passwordPlaceholder")
                    : t("auth.login.passwordPlaceholder")
                }
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />

              {mode === "register" ? (
                <p className="text-xs text-muted">{t("privacy.signupNotice")}</p>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="rounded-[8px] border border-danger-line bg-danger-bg px-3 py-2 text-xs text-danger"
                >
                  {error}
                </p>
              ) : null}

              <Button type="submit" variant="primary" disabled={submitting} className="mt-1 w-full">
                {submitting
                  ? t("common.wait")
                  : mode === "login"
                    ? t("auth.login.submit")
                    : t("auth.register.submit")}
              </Button>
            </form>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="mt-4 w-full cursor-pointer text-center text-xs text-muted underline hover:text-fg"
            >
              {t("privacy.title")}
            </button>
          </div>
        </div>
      </main>

      <Footer minimal />
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
