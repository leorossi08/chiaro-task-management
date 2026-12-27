import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { Footer } from "../../shared/layout/Footer";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { useAuth } from "./AuthContext";

export function AuthPage() {
  const { login, register } = useAuth();
  const { t } = useTranslation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    <div className="flex min-h-[100dvh] flex-col bg-black text-[#fafafa]">
      <header className="shrink-0 border-b border-[#262626] bg-black/95 pt-safe">
        <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6">
          <span className="text-base sm:text-lg font-semibold tracking-tight text-[#fafafa]">
            {t("app.brand")}
          </span>
          <LanguageToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm">
          <div className="mb-6 sm:mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-[#fafafa]">
              {t("app.brand")}
            </h1>
            <p className="mt-1.5 text-sm text-[#a1a1aa]">{t("app.tagline")}</p>
          </div>

          <div className="rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-5 sm:p-6">
            <div className="mb-5 sm:mb-6 flex gap-2 border-b border-[#262626] pb-4">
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

              {error ? (
                <p
                  role="alert"
                  className="rounded-[8px] border border-[#7f1d1d] bg-[#140707] px-3 py-2 text-xs text-[#f87171]"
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
          </div>
        </div>
      </main>

      <Footer minimal />
    </div>
  );
}
