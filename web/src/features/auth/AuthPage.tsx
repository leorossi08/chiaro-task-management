import { Settings } from "lucide-react";
import { LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { ThemeToggle } from "../../shared/theme/ThemeToggle";
import { Modal } from "../../shared/ui/Modal";
import { Logo } from "../../shared/ui/Logo";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { ApiError } from "../../shared/lib/api";
import { Footer } from "../../shared/layout/Footer";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { PasswordInput } from "../../shared/ui/PasswordInput";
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

  /** Arrows move between the two tabs, as in any tab list. */
  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = mode === "login" ? "register" : "login";
    show(next);
    document.getElementById(`auth-tab-${next}`)?.focus();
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

  const [noticeBefore, noticeAfter] = t("privacy.signupNotice").split(t("privacy.signupNoticeLink"));

  return (
    <div className="scene-page flex min-h-[100dvh] flex-col bg-bg text-fg">
      <header className="shrink-0 pt-safe">
        <div className="flex h-14 w-full items-center justify-end gap-1.5 px-4 sm:px-6">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={t("navigation.settings")}
            title={t("navigation.settings")}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border border-line text-muted hover:border-faint hover:text-fg sm:h-8 sm:w-8"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pt-1 pb-6 sm:py-4">
        <div className="w-full max-w-sm">
          <div className="mb-5 text-center sm:mb-6">
            <h1 aria-label={t("app.brand")}>
              <Logo variant="stacked" className="text-4xl" animated />
            </h1>
            <p className="mt-1.5 text-sm text-muted">{t("app.tagline")}</p>
          </div>

          <div className="rounded-[8px] border border-line bg-surface p-5 sm:p-6">
            {challenge ? (
              <CodeStep challenge={challenge} onLeave={leaveCode} />
            ) : (
              <>
                {mode === "forgot" ? null : (
                  <div
                    role="tablist"
                    aria-label={t("auth.tablistLabel")}
                    onKeyDown={handleTabKey}
                    className="mb-5 flex gap-2 border-b border-line pb-4"
                  >
                    {(["login", "register"] as const).map((tab) => (
                      <Button
                        key={tab}
                        id={`auth-tab-${tab}`}
                        role="tab"
                        aria-selected={mode === tab}
                        aria-controls="auth-panel"
                        tabIndex={mode === tab ? 0 : -1}
                        variant={mode === tab ? "primary" : "secondary"}
                        size="sm"
                        className="flex-1"
                        onClick={() => show(tab)}
                      >
                        {t(`auth.${tab}.tab`)}
                      </Button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="flex flex-col gap-4"
                  {...(mode === "forgot"
                    ? {}
                    : { id: "auth-panel", role: "tabpanel", "aria-labelledby": `auth-tab-${mode}` })}
                >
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
                    <PasswordInput
                      // Each tab starts with the password hidden again.
                      key={mode}
                      id="auth-password"
                      label={t("auth.fields.password")}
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
                    <p className="text-xs text-muted">
                      {noticeBefore}
                      {noticeAfter === undefined ? null : (
                        <>
                          <button
                            type="button"
                            onClick={() => setPrivacyOpen(true)}
                            className="cursor-pointer underline underline-offset-2 hover:text-fg"
                          >
                            {t("privacy.signupNoticeLink")}
                          </button>
                          {noticeAfter}
                        </>
                      )}
                    </p>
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
                    className="mt-2 min-h-11 w-full cursor-pointer touch-manipulation text-center text-xs text-muted underline hover:text-fg sm:mt-4 sm:min-h-0"
                  >
                    {mode === "login" ? t("auth.forgot.link") : t("auth.forgot.back")}
                  </button>
                ) : null}
              </>
            )}

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="mt-1 min-h-11 w-full cursor-pointer touch-manipulation text-center text-xs text-muted underline hover:text-fg sm:mt-4 sm:min-h-0"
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
