import { useTranslation } from "react-i18next";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { AuthPage } from "./features/auth/AuthPage";
import { BoardPage } from "./features/tasks/BoardPage";

function AppShell() {
  const { user, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-black font-mono text-xs uppercase tracking-widest text-[#a1a1aa]">
        {t("app.loading")}
      </div>
    );
  }

  return user ? <BoardPage /> : <AuthPage />;
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
