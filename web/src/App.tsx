import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { AuthPage } from "./features/auth/AuthPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";
import { clearEmailLink, readEmailLink } from "./features/auth/resetLink";
import { BoardPage } from "./features/tasks/BoardPage";

function AppShell() {
  const { user, loading, sessionExpired, logout, confirmSignup } = useAuth();
  const { t } = useTranslation();
  const [link, setLink] = useState(readEmailLink);
  const [passwordChanged, setPasswordChanged] = useState(false);

  useEffect(() => {
    // A link pasted into a tab that is already open only changes the "#": nothing reloads.
    function openLink() {
      const opened = readEmailLink();
      if (!opened) return;
      setLink(opened);
      clearEmailLink();
    }
    clearEmailLink();
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, []);

  async function finishReset(changed: boolean) {
    // The new password ended every session: leave the one this screen still shows.
    if (changed && user) await logout().catch(() => undefined);
    setPasswordChanged(changed);
    setLink(null);
  }

  if (loading) {
    return (
      <div className="scene-page flex min-h-[100dvh] items-center justify-center bg-bg font-mono text-xs uppercase tracking-widest text-muted">
        {t("app.loading")}
      </div>
    );
  }

  if (link?.kind === "confirm") {
    const token = link.token;
    return (
      <ResetPasswordPage
        token={token}
        signup={(name, password) => confirmSignup(token, name, password)}
        onDone={() => setLink(null)}
      />
    );
  }

  if (link) {
    return <ResetPasswordPage token={link.token} onDone={(changed) => void finishReset(changed)} />;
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
