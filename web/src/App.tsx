import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { AuthPage } from "./features/auth/AuthPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { clearResetToken, readResetToken } from "./features/auth/resetLink";
import { BoardPage } from "./features/tasks/BoardPage";

function AppShell() {
  const { user, loading, sessionExpired, logout } = useAuth();
  const { t } = useTranslation();
  const [resetToken, setResetToken] = useState(readResetToken);
  const [passwordChanged, setPasswordChanged] = useState(false);

  useEffect(() => {
    // A link pasted into a tab that is already open only changes the "#": nothing reloads.
    function openLink() {
      const token = readResetToken();
      if (!token) return;
      setResetToken(token);
      clearResetToken();
    }
    clearResetToken();
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, []);

  async function finishReset(changed: boolean) {
    // The new password ended every session: leave the one this screen still shows.
    if (changed && user) await logout().catch(() => undefined);
    setPasswordChanged(changed);
    setResetToken(null);
  }

  if (loading) {
    return (
      <div className="scene-page flex min-h-[100dvh] items-center justify-center bg-bg font-mono text-xs uppercase tracking-widest text-muted">
        {t("app.loading")}
      </div>
    );
  }

  if (resetToken) {
    return <ResetPasswordPage token={resetToken} onDone={(changed) => void finishReset(changed)} />;
  }

  const authNotice = passwordChanged
    ? t("auth.reset.done")
    : sessionExpired
      ? t("errors.session_invalid")
      : null;

  return user ? <BoardPage /> : <AuthPage initialNotice={authNotice} />;
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
