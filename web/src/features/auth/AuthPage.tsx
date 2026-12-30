import { Settings } from "lucide-react";
import { LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { ThemeToggle } from "../../shared/theme/ThemeToggle";
import { Modal } from "../../shared/ui/Modal";
import { Logo } from "../../shared/ui/Logo";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { ApiError } from "../../shared/lib/api";
import { Footer } from "../../shared/layout/Footer";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { forgotPassword } from "./api";
import { useAuth } from "./AuthContext";
import { CodeStep } from "./CodeStep";
import { PrivacyModal } from "./PrivacyModal";

export function AuthPage({ initialNotice = null }: { initialNotice?: string | null }) {
  const { login, register } = useAuth();
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [notice, setNotice] = useState(initialNotice);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  /** Back to the password, with the reason when there is one. */
  function leaveCode(reason: string | null) {
    setChallenge(null);
    setPassword("");
    setError(reason);
  }

  function show(next: "login" | "register" | "forgot") {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else if (mode === "register") {
        await register(name, email, password);
      } else {
        await forgotPassword({ email, language: i18n.resolvedLanguage ?? "pt-BR" });
        setNotice(t("auth.forgot.sent"));
      }
    } catch (err) {
      if (err instanceof ApiError && err.challenge) setChallenge(err.challenge);
      else setError(translateApiError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="scene-page flex min-h-[100dvh] flex-col bg-bg text-fg">
      <header className="shrink-0 border-b border-line bg-bg/95 pt-safe">
        <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("navigation.settings")}
              title={t("navigation.settings")}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border border-line text-muted hover:border-faint hover:text-fg sm:h-8 sm:w-8"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center sm:mb-8">
            <h1>
              <Logo variant="stacked" className="text-4xl" animated />
            </h1>
            <p className="mt-1.5 text-sm text-muted">{t("app.tagline")}</p>
          </div>

          <div className="rounded-[8px] border border-line bg-surface p-5 sm:p-6">
            {challenge ? (
              <CodeStep challenge={challenge} onLeave={leaveCode} />
            ) : (
              <>
                <div className="mb-5 sm:mb-6 flex gap-2 border-b border-line pb-4">
                  <Button
                    variant={mode === "login" ? "primary" : "secondary"}
                    size="sm"
                    className="flex-1"
                    onClick={() => show("login")}
                  >
                    {t("auth.login.tab")}
                  </Button>
                  <Button
                    variant={mode === "register" ? "primary" : "secondary"}
                    size="sm"
                    className="flex-1"
                    onClick={() => show("register")}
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

                  {mode === "forgot" ? (
                    <p className="text-xs text-muted">{t("auth.forgot.hint")}</p>
                  ) : (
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
                  )}

                  {mode === "register" ? (
                    <p className="text-xs text-muted">{t("privacy.signupNotice")}</p>
                  ) : null}

                  {notice ? (
                    <p role="status" className="rounded-[8px] border border-line px-3 py-2 text-xs">
                      {notice}
                    </p>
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
                        : mode === "register"
                          ? t("auth.register.submit")
                          : t("auth.forgot.submit")}
                  </Button>
                </form>

                {mode !== "register" ? (
                  <button
                    type="button"
                    onClick={() => show(mode === "login" ? "forgot" : "login")}
                    className="mt-4 w-full cursor-pointer text-center text-xs text-muted underline hover:text-fg"
                  >
                    {mode === "login" ? t("auth.forgot.link") : t("auth.forgot.back")}
                  </button>
                ) : null}
              </>
            )}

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
      <Modal
        open={settingsOpen}
        title={t("navigation.settings")}
        onClose={() => setSettingsOpen(false)}
      >
        <h3 className="mb-2 text-sm font-medium text-fg">{t("language.title")}</h3>
        <LanguageToggle fullLabels />
      </Modal>
    </div>
  );
}
